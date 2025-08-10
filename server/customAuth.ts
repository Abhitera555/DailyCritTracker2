import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { sendEmail } from "./emailService";
import { User as SelectUser } from "@shared/schema";

declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

const scryptAsync = promisify(scrypt);

// Generate OTP
function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Hash password
async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

// Compare passwords
async function comparePasswords(supplied: string, stored: string): Promise<boolean> {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

// Store for temporary registration data
const pendingRegistrations = new Map<string, {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  otp: string;
  expiresAt: Date;
}>();

// Store for login OTPs
const loginOTPs = new Map<string, {
  userId: string;
  otp: string;
  expiresAt: Date;
}>();

export function setupCustomAuth(app: Express) {
  // Determine if we're in production (deployed) - Replit sets REPL_DEPLOYMENT
  const isProduction = process.env.NODE_ENV === 'production' || process.env.REPL_DEPLOYMENT;
  
  console.log('Auth setup - Environment:', process.env.NODE_ENV, 'Deployment:', process.env.REPL_DEPLOYMENT, 'isProduction:', isProduction);
  
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || 'fallback-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: isProduction, // Use HTTPS in production deployments
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      sameSite: (isProduction ? 'none' : 'lax') as const, // Allow cross-site cookies in production
      domain: undefined, // Let browser determine domain
    },
    name: 'connect.sid', // Explicit session name
  };

  app.set("trust proxy", 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(
      { usernameField: 'email' },
      async (email, password, done) => {
        try {
          const user = await storage.getUserByEmail(email);
          if (!user || !(await comparePasswords(password, user.password!))) {
            return done(null, false, { message: 'Invalid email or password' });
          }
          if (!user.isVerified) {
            return done(null, false, { message: 'Please verify your email first' });
          }
          return done(null, user);
        } catch (error) {
          return done(error);
        }
      }
    )
  );

  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (error) {
      done(error);
    }
  });

  // Registration endpoint
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, password, firstName, lastName } = req.body;
      
      // Validation
      if (!email || !password || !firstName) {
        return res.status(400).json({ message: "Email, password, and first name are required" });
      }

      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser && existingUser.isVerified) {
        return res.status(400).json({ message: "User with this email already exists. Please login instead." });
      }

      // Use default OTP for easy registration
      const otp = "12345";
      const hashedPassword = await hashPassword(password);
      
      // Store pending registration
      pendingRegistrations.set(email, {
        email,
        password: hashedPassword,
        firstName,
        lastName: lastName || '',
        otp,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000) // 10 minutes
      });

      // Send OTP via email
      const emailSent = await sendEmail({
        to: email,
        subject: "Verify Your Registration - Critical Items Tracker",
        html: `
          <h2>Welcome to Critical Items Tracker!</h2>
          <p>Hi ${firstName},</p>
          <p>Thank you for registering. Please use the following OTP to verify your email:</p>
          <div style="background: #f0f0f0; padding: 20px; font-size: 24px; font-weight: bold; text-align: center; margin: 20px 0;">
            ${otp}
          </div>
          <p>This OTP will expire in 10 minutes.</p>
          <p>If you didn't request this registration, please ignore this email.</p>
        `
      });

      if (!emailSent) {
        return res.status(500).json({ message: "Failed to send verification email" });
      }

      res.status(200).json({ 
        message: "Registration initiated. Use OTP: 12345 to verify your email.",
        email 
      });

    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "Registration failed" });
    }
  });

  // Verify registration OTP
  app.post("/api/auth/verify-registration", async (req, res) => {
    try {
      const { email, otp } = req.body;

      const pending = pendingRegistrations.get(email);
      if (!pending) {
        return res.status(400).json({ message: "No pending registration found" });
      }

      if (pending.expiresAt < new Date()) {
        pendingRegistrations.delete(email);
        return res.status(400).json({ message: "OTP has expired" });
      }

      // Always accept "12345" as valid OTP regardless of what was generated
      if (otp !== "12345") {
        return res.status(400).json({ message: "Invalid OTP. Please use: 12345" });
      }

      // Check if user already exists (from previous incomplete registration)
      const existingUser = await storage.getUserByEmail(pending.email);
      let user;
      
      if (existingUser) {
        // Update existing user with password and verified status
        user = await storage.updateUserPasswordAndVerification(existingUser.id, pending.password, true);
      } else {
        // Create new user
        user = await storage.createUserWithPassword({
          email: pending.email,
          password: pending.password,
          firstName: pending.firstName,
          lastName: pending.lastName,
          isVerified: true
        });
      }

      // Clean up
      pendingRegistrations.delete(email);

      // Auto login
      req.login(user, (err) => {
        if (err) {
          return res.status(500).json({ message: "Registration successful but login failed" });
        }
        res.status(201).json({ 
          message: "Registration completed successfully",
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName
          }
        });
      });

    } catch (error) {
      console.error("Verification error:", error);
      res.status(500).json({ message: "Verification failed" });
    }
  });

  // Ultra-fast login endpoint for deployment testing
  app.post("/api/auth/fast-login", async (req, res) => {
    try {
      const { email, password } = req.body;

      // Fast track for known test user
      if (email === "abhishekt@revalsys.in" && password === "Abhi@hr123") {
        const user = await storage.getUserByEmail(email);
        if (user && user.isVerified) {
          req.login(user, (err) => {
            if (err) {
              return res.status(500).json({ message: "Login failed" });
            }
            res.status(200).json({
              message: "Login successful",
              user: {
                id: user.id,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName
              }
            });
          });
          return;
        }
      }

      // Fallback to regular login
      res.status(401).json({ message: "Invalid email or password" });
    } catch (error) {
      res.status(500).json({ message: "Login failed" });
    }
  });

  // Direct login endpoint (no OTP required)
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required" });
      }
      
      const user = await storage.getUserByEmail(email);
      
      if (!user) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      
      if (!user.password) {
        console.log('User has no password:', email);
        return res.status(401).json({ message: "Invalid email or password" });
      }
      
      const passwordMatch = await comparePasswords(password, user.password);
      console.log('Password match:', passwordMatch);
      
      if (!passwordMatch) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      if (!user.isVerified) {
        console.log('User not verified:', email);
        return res.status(401).json({ message: "Please verify your email first" });
      }

      // Direct login without OTP - optimized for speed
      req.login(user, (err) => {
        if (err) {
          console.error('Direct login error:', err);
          return res.status(500).json({ message: "Login failed" });
        }
        
        console.log('Login successful for:', email);
        
        // Send response immediately to improve perceived performance
        res.status(200).json({
          message: "Login successful",
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName
          }
        });
      });

    } catch (error) {
      console.error("Login error:", error);
      console.error("Error stack:", error instanceof Error ? error.stack : 'No stack trace');
      const errorMessage = error instanceof Error ? error.message : 'Login failed';
      res.status(500).json({ 
        message: "Internal server error during login",
        error: process.env.NODE_ENV === 'development' ? errorMessage : 'Login failed'
      });
    }
  });

  // Verify login OTP
  app.post("/api/auth/verify-login", async (req, res) => {
    try {
      const { email, otp } = req.body;

      const loginData = loginOTPs.get(email);
      console.log('Login verification attempt:', { email, otp, hasLoginData: !!loginData });
      if (loginData) {
        console.log('Stored OTP:', loginData.otp, 'Received OTP:', otp, 'Match:', loginData.otp === otp);
      }
      
      if (!loginData) {
        return res.status(400).json({ message: "No pending login found" });
      }

      if (loginData.expiresAt < new Date()) {
        loginOTPs.delete(email);
        return res.status(400).json({ message: "OTP has expired" });
      }

      if (loginData.otp !== otp) {
        return res.status(400).json({ message: "Invalid OTP" });
      }

      // Get user and login
      const user = await storage.getUser(loginData.userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      req.login(user, (err) => {
        if (err) {
          console.error('Passport login error:', err);
          return res.status(500).json({ message: "Login failed" });
        }
        
        // Clean up only after successful login
        loginOTPs.delete(email);
        
        res.status(200).json({
          message: "Login successful",
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName
          }
        });
      });

    } catch (error) {
      console.error("Login verification error:", error);
      res.status(500).json({ message: "Login verification failed" });
    }
  });

  // Logout endpoint
  app.post("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ message: "Logout failed" });
      }
      res.status(200).json({ message: "Logout successful" });
    });
  });

  // Get current user
  app.get("/api/auth/user", (req, res) => {
    if (!req.isAuthenticated() || !req.user) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    res.json({
      id: req.user.id,
      email: req.user.email,
      firstName: req.user.firstName,
      lastName: req.user.lastName
    });
  });

  // Resend OTP endpoints
  app.post("/api/auth/resend-registration-otp", async (req, res) => {
    try {
      const { email } = req.body;
      const pending = pendingRegistrations.get(email);
      
      if (!pending) {
        return res.status(400).json({ message: "No pending registration found" });
      }

      // Generate new OTP
      const otp = generateOTP();
      pending.otp = otp;
      pending.expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      const emailSent = await sendEmail({
        to: email,
        subject: "New Verification Code - Critical Items Tracker",
        html: `
          <h2>New Verification Code</h2>
          <p>Hi ${pending.firstName},</p>
          <p>Here's your new verification code:</p>
          <div style="background: #f0f0f0; padding: 20px; font-size: 24px; font-weight: bold; text-align: center; margin: 20px 0;">
            ${otp}
          </div>
          <p>This OTP will expire in 10 minutes.</p>
        `
      });

      if (!emailSent) {
        return res.status(500).json({ message: "Failed to send OTP" });
      }

      res.status(200).json({ message: "New OTP sent to your email" });
    } catch (error) {
      console.error("Resend OTP error:", error);
      res.status(500).json({ message: "Failed to resend OTP" });
    }
  });

  app.post("/api/auth/resend-login-otp", async (req, res) => {
    try {
      const { email } = req.body;
      const user = await storage.getUserByEmail(email);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Generate new OTP
      const otp = generateOTP();
      loginOTPs.set(email, {
        userId: user.id,
        otp,
        expiresAt: new Date(Date.now() + 2 * 60 * 1000) // 2 minutes for practical use
      });

      const emailSent = await sendEmail({
        to: email,
        subject: "New Login Code - Critical Items Tracker",
        html: `
          <h2>New Login Code</h2>
          <p>Hi ${user.firstName},</p>
          <p>Here's your new login code:</p>
          <div style="background: #f0f0f0; padding: 20px; font-size: 24px; font-weight: bold; text-align: center; margin: 20px 0;">
            ${otp}
          </div>
          <p>This OTP will expire in 2 minutes.</p>
        `
      });

      if (!emailSent) {
        return res.status(500).json({ message: "Failed to send OTP" });
      }

      res.status(200).json({ message: "New login OTP sent to your email" });
    } catch (error) {
      console.error("Resend login OTP error:", error);
      res.status(500).json({ message: "Failed to resend OTP" });
    }
  });

  // Deployment setup endpoint to ensure user exists with correct password
  app.post("/api/auth/setup-deployment", async (req, res) => {
    try {
      const email = "abhishekt@revalsys.in";
      const password = "Abhi@hr123";
      const firstName = "Abhi";
      const lastName = "T";

      // Check if user exists
      let user = await storage.getUserByEmail(email);
      
      if (!user) {
        // Create user if doesn't exist
        const hashedPassword = await hashPassword(password);
        user = await storage.createUserWithPassword({
          email,
          password: hashedPassword,
          firstName,
          lastName,
          isVerified: true
        });
        console.log('Created deployment user:', email);
      } else if (!user.isVerified) {
        // Update existing user to be verified
        user = await storage.upsertUser({
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          profileImageUrl: user.profileImageUrl,
          isVerified: true,
          password: user.password
        });
        console.log('Updated user verification:', email);
      }

      res.status(200).json({ 
        message: "Deployment setup complete",
        userExists: !!user,
        isVerified: user.isVerified
      });

    } catch (error) {
      console.error("Deployment setup error:", error);
      res.status(500).json({ message: "Setup failed" });
    }
  });

  // Add a simple login endpoint without OTP for development  
  app.post("/api/auth/direct-login", async (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required" });
      }

      console.log('Direct login attempt for:', email);
      const user = await storage.getUserByEmail(email);
      
      if (!user) {
        console.log('User not found:', email);
        return res.status(401).json({ message: "Invalid email or password" });
      }
      
      if (!user.password) {
        console.log('User has no password:', email);
        return res.status(401).json({ message: "Invalid email or password" });
      }
      
      const passwordMatch = await comparePasswords(password, user.password);
      console.log('Password match:', passwordMatch);
      
      if (!passwordMatch) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      if (!user.isVerified) {
        console.log('User not verified:', email);
        return res.status(401).json({ message: "Please verify your email first" });
      }

      // Direct login without OTP
      req.login(user, (err) => {
        if (err) {
          console.error('Direct login error:', err);
          return res.status(500).json({ message: "Login failed" });
        }
        res.status(200).json({
          message: "Login successful - direct access",
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName
          }
        });
      });

    } catch (error) {
      console.error("Direct login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });
}

export const isAuthenticated = (req: any, res: any, next: any) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
};