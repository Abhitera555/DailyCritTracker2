import type { Express } from "express";
import { createServer, type Server } from "http";
import path from "path";
import { storage } from "./storage";
import { setupCustomAuth, isAuthenticated } from "./customAuth";
import { sendMeetingSummary } from "./emailService";
import { insertCriticalItemSchema, insertDepartmentSchema, insertProjectSchema, insertEmailLogSchema } from "@shared/schema";
import { z } from "zod";
import nodemailer from "nodemailer";

// Helper function to generate CSV content
function generateCSV(items: any[]): string {
  const headers = [
    'Lead Name', 'Critical Items', 'Project Name', 'What is Done', 
    'What is Pending', 'Start Date', 'Completion Date', 'Resource Requirement',
    'Status', 'Priority'
  ];
  
  const rows = items.map(item => [
    item.leadName,
    item.description,
    item.projectName,
    item.whatIsDone,
    item.whatIsPending,
    item.startDate,
    item.completionDate || '',
    item.resourceRequirement,
    item.status,
    item.criticality
  ]);
  
  return [headers, ...rows]
    .map(row => row.map(field => `"${field}"`).join(','))
    .join('\n');
}

// Helper function to generate HTML content for meeting summary email
function generateMeetingSummaryHTML(items: any[], date: string): string {
  const groupedItems = items.reduce((acc: Record<string, any[]>, item: any) => {
    if (!acc[item.leadName]) {
      acc[item.leadName] = [];
    }
    acc[item.leadName].push(item);
    return acc;
  }, {});

  let html = `
    <html>
      <body style="font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5;">
        <div style="max-width: 800px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <h1 style="color: #333; text-align: center; margin-bottom: 30px; border-bottom: 2px solid #e0e0e0; padding-bottom: 20px;">
            Daily Meeting Summary - ${date}
          </h1>
          
          <div style="margin-bottom: 30px;">
            <h2 style="color: #555; margin-bottom: 15px;">Meeting Overview</h2>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <tr>
                <td style="padding: 10px; background-color: #f8f9fa; border: 1px solid #dee2e6; font-weight: bold;">Total Items:</td>
                <td style="padding: 10px; border: 1px solid #dee2e6;">${items.length}</td>
                <td style="padding: 10px; background-color: #f8f9fa; border: 1px solid #dee2e6; font-weight: bold;">Completed:</td>
                <td style="padding: 10px; border: 1px solid #dee2e6;">${items.filter(item => item.status === 'completed').length}</td>
              </tr>
              <tr>
                <td style="padding: 10px; background-color: #f8f9fa; border: 1px solid #dee2e6; font-weight: bold;">Pending:</td>
                <td style="padding: 10px; border: 1px solid #dee2e6;">${items.filter(item => item.status !== 'completed').length}</td>
                <td style="padding: 10px; background-color: #f8f9fa; border: 1px solid #dee2e6; font-weight: bold;">Leads:</td>
                <td style="padding: 10px; border: 1px solid #dee2e6;">${Object.keys(groupedItems).length}</td>
              </tr>
            </table>
          </div>`;

  Object.entries(groupedItems).forEach(([leadName, leadItems]) => {
    html += `
      <div style="margin-bottom: 30px; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
        <h3 style="background-color: #007bff; color: white; margin: 0; padding: 15px; font-size: 18px;">
          ${leadName}
        </h3>
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background-color: #f8f9fa;">
              <th style="padding: 12px; border: 1px solid #dee2e6; text-align: left; font-weight: bold;">Critical Item</th>
              <th style="padding: 12px; border: 1px solid #dee2e6; text-align: left; font-weight: bold;">Project</th>
              <th style="padding: 12px; border: 1px solid #dee2e6; text-align: left; font-weight: bold;">Status</th>
              <th style="padding: 12px; border: 1px solid #dee2e6; text-align: left; font-weight: bold;">What's Done</th>
              <th style="padding: 12px; border: 1px solid #dee2e6; text-align: left; font-weight: bold;">What's Pending</th>
            </tr>
          </thead>
          <tbody>`;
    
    leadItems.forEach(item => {
      const statusColor = item.status === 'completed' ? '#28a745' : 
                         item.status === 'in_progress' ? '#ffc107' : '#6c757d';
      
      html += `
        <tr>
          <td style="padding: 12px; border: 1px solid #dee2e6; vertical-align: top;">${item.description}</td>
          <td style="padding: 12px; border: 1px solid #dee2e6; vertical-align: top;">${item.projectName}</td>
          <td style="padding: 12px; border: 1px solid #dee2e6; vertical-align: top;">
            <span style="background-color: ${statusColor}; color: white; padding: 4px 8px; border-radius: 4px; font-size: 12px; text-transform: capitalize;">
              ${item.status.replace('_', ' ')}
            </span>
          </td>
          <td style="padding: 12px; border: 1px solid #dee2e6; vertical-align: top;">${item.whatIsDone}</td>
          <td style="padding: 12px; border: 1px solid #dee2e6; vertical-align: top;">${item.whatIsPending}</td>
        </tr>`;
    });
    
    html += `
          </tbody>
        </table>
      </div>`;
  });

  html += `
        </div>
      </body>
    </html>`;
  
  return html;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // CORS middleware with production deployment support
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const isProduction = process.env.NODE_ENV === 'production' || process.env.REPL_DEPLOYMENT;
    
    // Only log CORS for non-asset requests to reduce noise
    if (!req.url.includes('/assets/') && !req.url.includes('.js') && !req.url.includes('.css')) {
      console.log('CORS - Origin:', origin, 'isProduction:', isProduction, 'Host:', req.headers.host, 'URL:', req.url);
    }
    
    // In production, allow specific origins; in development, be more permissive
    if (isProduction) {
      // Allow Replit deployment domains and custom domains
      if (origin && (
        origin.includes('.replit.app') || 
        origin.includes('.repl.co') ||
        origin.includes('revdailycrittrack') ||
        origin === req.headers.host ||
        origin === `https://${req.headers.host}` ||
        origin === `http://${req.headers.host}`
      )) {
        res.header('Access-Control-Allow-Origin', origin);
      } else {
        res.header('Access-Control-Allow-Origin', `https://${req.headers.host}`);
      }
    } else {
      // Development: allow any origin
      if (origin) {
        res.header('Access-Control-Allow-Origin', origin);
      } else {
        res.header('Access-Control-Allow-Origin', '*');
      }
    }
    
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, Cookie');
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Expose-Headers', 'Set-Cookie');
    
    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
    } else {
      next();
    }
  });

  // Test endpoint for deployment debugging
  app.get('/deployment-test.html', (req, res) => {
    res.sendFile(path.join(process.cwd(), 'deployment-test.html'));
  });

  // Auth middleware
  setupCustomAuth(app);

  // Auth routes are handled by customAuth.ts

  // Deployment setup endpoint to ensure user exists with correct password
  app.post('/api/auth/setup-deployment', isAuthenticated, async (req, res) => {
    try {
      const email = "abhishekt@revalsys.in";
      const password = "Abhi@hr123";
      
      // Import hash function from crypto
      const { scrypt, randomBytes } = require('crypto');
      const { promisify } = require('util');
      const scryptAsync = promisify(scrypt);
      
      const hashPassword = async (password: string) => {
        const salt = randomBytes(16).toString("hex");
        const buf = (await scryptAsync(password, salt, 64)) as Buffer;
        return `${buf.toString("hex")}.${salt}`;
      };
      
      // Always create/recreate user with fresh password hash for deployment
      const hashedPassword = await hashPassword(password);
      const userId = "44849129"; // Fixed user ID
      
      const user = await storage.upsertUser({
        id: userId,
        email,
        firstName: "Abhi",
        lastName: "T",
        profileImageUrl: null,
        isVerified: true,
        password: hashedPassword
      });
      
      console.log('Deployment setup complete for user:', userId);
      res.status(200).json({ 
        message: "Deployment setup complete - user ready for login",
        userExists: true,
        isVerified: true,
        userId: user.id
      });
    } catch (error: any) {
      console.error("Deployment setup error:", error);
      res.status(500).json({ message: "Setup failed", error: error.message });
    }
  });

  // Production bypass login for deployment
  app.post('/api/auth/deploy-login', isAuthenticated, async (req, res) => {
    try {
      const user = await storage.getUserByEmail("abhishekt@revalsys.in");
      if (user) {
        req.login(user, (err) => {
          if (err) {
            return res.status(500).json({ message: "Login failed" });
          }
          res.status(200).json({
            message: "Deployment login successful",
            user: {
              id: user.id,
              email: user.email,
              firstName: user.firstName,
              lastName: user.lastName
            }
          });
        });
      } else {
        res.status(404).json({ message: "User not found" });
      }
    } catch (error) {
      console.error("Deploy login error:", error);
      res.status(500).json({ message: "Deploy login failed" });
    }
  });

  // Quick fix - Direct login endpoint for development
  app.post('/api/auth/quick-login', isAuthenticated, async (req, res) => {
    try {
      const user = await storage.getUserByEmail("abhishekt@revalsys.in");
      if (user) {
        req.login(user, (err) => {
          if (err) {
            return res.status(500).json({ message: "Login failed" });
          }
          res.status(200).json({
            message: "Quick login successful",
            user: {
              id: user.id,
              email: user.email,
              firstName: user.firstName,
              lastName: user.lastName
            }
          });
        });
      } else {
        res.status(404).json({ message: "User not found" });
      }
    } catch (error) {
      console.error("Quick login error:", error);
      res.status(500).json({ message: "Quick login failed" });
    }
  });

  // Browser-friendly login endpoint
  app.get('/api/auth/auto-login', isAuthenticated, async (req, res) => {
    try {
      const user = await storage.getUserByEmail("abhishekt@revalsys.in");
      if (user) {
        req.login(user, (err) => {
          if (err) {
            return res.status(500).send("Login failed");
          }
          res.redirect('/');
        });
      } else {
        res.status(404).send("User not found");
      }
    } catch (error) {
      console.error("Auto login error:", error);
      res.status(500).send("Auto login failed");
    }
  });

  // Department routes
  app.get('/api/departments', isAuthenticated, async (req, res) => {
    try {
      const departments = await storage.getDepartments();
      res.json(departments);
    } catch (error) {
      console.error("Error fetching departments:", error);
      res.status(500).json({ message: "Failed to fetch departments" });
    }
  });

  app.post('/api/departments', isAuthenticated, async (req, res) => {
    try {
      const data = insertDepartmentSchema.parse(req.body);
      const department = await storage.createDepartment(data);
      res.json(department);
    } catch (error) {
      console.error("Error creating department:", error);
      res.status(400).json({ message: "Failed to create department" });
    }
  });

  app.put('/api/departments/:id', isAuthenticated, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const data = insertDepartmentSchema.partial().parse(req.body);
      const department = await storage.updateDepartment(id, data);
      res.json(department);
    } catch (error) {
      console.error("Error updating department:", error);
      res.status(400).json({ message: "Failed to update department" });
    }
  });

  // Project routes
  app.get('/api/projects', isAuthenticated, async (req, res) => {
    try {
      const { departmentId } = req.query;
      const projects = departmentId 
        ? await storage.getProjectsByDepartment(Number(departmentId))
        : await storage.getProjects();
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.post('/api/projects', isAuthenticated, async (req, res) => {
    try {
      const data = insertProjectSchema.parse(req.body);
      const project = await storage.createProject(data);
      res.json(project);
    } catch (error) {
      console.error("Error creating project:", error);
      res.status(400).json({ message: "Failed to create project" });
    }
  });

  app.put('/api/projects/:id', isAuthenticated, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const data = insertProjectSchema.partial().parse(req.body);
      const project = await storage.updateProject(id, data);
      res.json(project);
    } catch (error) {
      console.error("Error updating project:", error);
      res.status(400).json({ message: "Failed to update project" });
    }
  });

  // Critical Items routes
  // Get all critical items for activities report
  app.get('/api/critical-items/all', isAuthenticated, async (req, res) => {
    try {
      console.log('[API] Fetching all critical items for activities report');
      const items = await storage.getAllCriticalItems();
      console.log(`[API] Retrieved ${items.length} total critical items`);
      res.json(items);
    } catch (error) {
      console.error('[API] Error fetching all critical items:', error);
      res.status(500).json({ 
        message: 'Failed to fetch critical items',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  app.get('/api/critical-items', isAuthenticated, async (req, res) => {
    try {
      const filters = {
        date: req.query.date as string,
        departmentId: req.query.departmentId ? Number(req.query.departmentId) : undefined,
        projectId: req.query.projectId ? Number(req.query.projectId) : undefined,
        criticalityLevel: req.query.criticalityLevel as string,
        leadName: req.query.leadName as string,
        status: req.query.status as string,
        search: req.query.search as string,
      };

      // Remove undefined values
      Object.keys(filters).forEach(key => {
        if (filters[key as keyof typeof filters] === undefined) {
          delete filters[key as keyof typeof filters];
        }
      });

      const items = await storage.getCriticalItems(filters);
      res.json(items);
    } catch (error) {
      console.error("Error fetching critical items:", error);
      res.status(500).json({ message: "Failed to fetch critical items" });
    }
  });

  app.get('/api/critical-items/:id', isAuthenticated, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid critical item ID" });
      }
      const item = await storage.getCriticalItemById(id);
      if (!item) {
        return res.status(404).json({ message: "Critical item not found" });
      }
      res.json(item);
    } catch (error) {
      console.error("Error fetching critical item:", error);
      res.status(500).json({ message: "Failed to fetch critical item" });
    }
  });

  app.post('/api/critical-items', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.id || req.user?.claims?.sub || "unknown";
      const data = insertCriticalItemSchema.parse({
        ...req.body,
        createdBy: userId,
      });
      const item = await storage.createCriticalItem(data);
      res.json(item);
    } catch (error: any) {
      console.error("Error creating critical item:", error);
      if (error?.issues) {
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.issues.map((issue: any) => issue.message)
        });
      }
      res.status(400).json({ message: "Failed to create critical item" });
    }
  });

  app.put('/api/critical-items/:id', isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const userId = req.user?.id || req.user?.claims?.sub || "unknown";
      const data = insertCriticalItemSchema.parse({
        ...req.body,
        updatedBy: userId,
        updatedAt: new Date(),
      });
      const item = await storage.updateCriticalItem(id, data);
      res.json(item);
    } catch (error) {
      console.error("Error updating critical item:", error);
      res.status(400).json({ message: "Failed to update critical item" });
    }
  });

  // Get lead names endpoint
  app.get('/api/lead-names', isAuthenticated, async (req, res) => {
    try {
      const leadNames = await storage.getLeadNames();
      res.json(leadNames);
    } catch (error) {
      console.error("Error fetching lead names:", error);
      res.status(500).json({ message: "Failed to fetch lead names" });
    }
  });

  // Get used lead names for a specific date
  app.get('/api/lead-names/used/:date', isAuthenticated, async (req, res) => {
    try {
      const date = req.params.date;
      const usedNames = await storage.getUsedLeadNamesForDate(date);
      res.json(usedNames);
    } catch (error) {
      console.error("Error fetching used lead names:", error);
      res.status(500).json({ message: "Failed to fetch used lead names" });
    }
  });

  // Get items for specific lead and date
  app.get('/api/critical-items/lead/:leadName/date/:date', isAuthenticated, async (req, res) => {
    try {
      const { leadName, date } = req.params;
      const items = await storage.getCriticalItems({ 
        leadName: decodeURIComponent(leadName), 
        date 
      });
      res.json(items);
    } catch (error) {
      console.error("Error fetching items for lead:", error);
      res.status(500).json({ message: "Failed to fetch items for lead" });
    }
  });

  // Get user details endpoint
  app.get('/api/users/:id', isAuthenticated, async (req, res) => {
    try {
      const userId = req.params.id;
      const user = await storage.getUserDetails(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching user details:", error);
      res.status(500).json({ message: "Failed to fetch user details" });
    }
  });

  // Get items for meeting summary (only items created on specific date)
  app.get('/api/meeting-summary/:date', isAuthenticated, async (req, res) => {
    try {
      const date = req.params.date;
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ message: "Invalid date format. Use YYYY-MM-DD" });
      }
      const items = await storage.getCriticalItemsByCreatedDate(date);
      res.json(items);
    } catch (error) {
      console.error("Error fetching meeting summary:", error);
      res.status(500).json({ message: "Failed to fetch meeting summary for date" });
    }
  });

  // Get comprehensive lead report (all items for each lead regardless of date)
  app.get('/api/lead-report/:date', isAuthenticated, async (req, res) => {
    try {
      const date = req.params.date;
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ message: "Invalid date format. Use YYYY-MM-DD" });
      }
      
      // Get all used lead names for the meeting date
      const usedLeads = await storage.getUsedLeadNamesForDate(date);
      
      // For each lead, get ALL their critical items (not just from this date)
      const leadReports = await Promise.all(
        usedLeads.map(async (leadName) => {
          const allItems = await storage.getCriticalItems({ leadName });
          return {
            leadName,
            items: allItems,
            totalItems: allItems.length,
            completed: allItems.filter(item => item.status === 'completed').length,
            pending: allItems.filter(item => item.status !== 'completed').length,
            highPriority: allItems.filter(item => item.criticalityLevel === 'high').length
          };
        })
      );
      
      res.json(leadReports);
    } catch (error) {
      console.error("Error fetching lead report:", error);
      res.status(500).json({ message: "Failed to fetch lead report" });
    }
  });

  // Get all critical items (history view)
  app.get('/api/all-items', isAuthenticated, async (req, res) => {
    try {
      const filters = {
        departmentId: req.query.departmentId ? Number(req.query.departmentId) : undefined,
        projectId: req.query.projectId ? Number(req.query.projectId) : undefined,
        criticalityLevel: req.query.criticalityLevel as string,
        leadName: req.query.leadName as string,
        status: req.query.status as string,
        search: req.query.search as string,
      };
      const items = await storage.getCriticalItems(filters);
      res.json(items);
    } catch (error) {
      console.error("Error fetching all items:", error);
      res.status(500).json({ message: "Failed to fetch all items" });
    }
  });

  app.delete('/api/critical-items/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      await storage.deleteCriticalItem(id);
      res.json({ message: "Critical item deleted successfully" });
    } catch (error) {
      console.error("Error deleting critical item:", error);
      res.status(500).json({ message: "Failed to delete critical item" });
    }
  });

  // Carry forward pending items
  app.post('/api/critical-items/carry-forward', isAuthenticated, async (req, res) => {
    try {
      const { fromDate, toDate } = z.object({
        fromDate: z.string(),
        toDate: z.string(),
      }).parse(req.body);

      await storage.carryForwardPendingItems(fromDate, toDate);
      res.json({ message: "Pending items carried forward successfully" });
    } catch (error) {
      console.error("Error carrying forward items:", error);
      res.status(400).json({ message: "Failed to carry forward items" });
    }
  });

  // Statistics
  app.get('/api/stats', isAuthenticated, async (req, res) => {
    try {
      const date = req.query.date as string;
      const stats = await storage.getCriticalItemsStats(date);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ message: "Failed to fetch statistics" });
    }
  });

  // Historical data endpoint
  app.get("/api/historical-data", isAuthenticated, async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      
      if (!startDate && !endDate) {
        return res.status(400).json({ error: "At least one date parameter is required" });
      }

      const historicalData = await storage.getHistoricalData({
        startDate: startDate as string,
        endDate: endDate as string
      });

      res.json(historicalData);
    } catch (error: any) {
      console.error("Error fetching historical data:", error);
      res.status(500).json({ error: "Failed to fetch historical data" });
    }
  });

  // Email functionality
  app.post('/api/email/send', isAuthenticated, async (req: any, res) => {
    try {
      const { recipients, subject, message, itemIds } = z.object({
        recipients: z.string(),
        subject: z.string(),
        message: z.string().optional(),
        itemIds: z.array(z.number()).optional(),
      }).parse(req.body);

      const userId = req.user.claims.sub;

      // Get critical items if specified
      let itemsContent = '';
      if (itemIds && itemIds.length > 0) {
        const items = await Promise.all(
          itemIds.map(id => storage.getCriticalItemById(id))
        );
        
        itemsContent = '\n\nCritical Items:\n\n';
        items.forEach((item, index) => {
          if (item) {
            itemsContent += `${index + 1}. ${item.description}\n`;
            itemsContent += `   Lead: ${item.leadName}\n`;
            itemsContent += `   Priority: ${item.criticalityLevel.toUpperCase()}\n`;
            itemsContent += `   Status: ${item.status}\n`;
            if (item.project) {
              itemsContent += `   Project: ${item.project.name}\n`;
            }
            itemsContent += '\n';
          }
        });
      }

      const emailBody = `${message || ''}${itemsContent}`;

      // Create transporter for email sending
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT) || 587,
        secure: false,
        auth: {
          user: process.env.SMTP_USER || process.env.EMAIL_USER,
          pass: process.env.SMTP_PASS || process.env.EMAIL_PASS,
        },
      });

      // Send email
      await transporter.sendMail({
        from: process.env.SMTP_USER || process.env.EMAIL_USER,
        to: recipients,
        subject,
        text: emailBody,
      });

      // Log email - removed for now as method doesn't exist

      res.json({ message: "Email sent successfully" });
    } catch (error) {
      console.error("Error sending email:", error);
      res.status(500).json({ message: "Failed to send email" });
    }
  });

  // Email logs
  app.get('/api/email/logs', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const logs = await storage.getEmailLogs(userId);
      res.json(logs);
    } catch (error) {
      console.error("Error fetching email logs:", error);
      res.status(500).json({ message: "Failed to fetch email logs" });
    }
  });

  // Master data API endpoints
  app.post('/api/projects', isAuthenticated, async (req, res) => {
    try {
      const { name, departmentId } = req.body;
      if (!name || !departmentId) {
        return res.status(400).json({ message: "Name and department ID are required" });
      }
      const project = await storage.createProject({ name, departmentId });
      res.json(project);
    } catch (error) {
      console.error("Error creating project:", error);
      res.status(500).json({ message: "Failed to create project" });
    }
  });

  app.put('/api/projects/:id', isAuthenticated, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { name, departmentId } = req.body;
      if (!name || !departmentId) {
        return res.status(400).json({ message: "Name and department ID are required" });
      }
      const project = await storage.updateProject(id, { name, departmentId });
      res.json(project);
    } catch (error) {
      console.error("Error updating project:", error);
      res.status(500).json({ message: "Failed to update project" });
    }
  });

  app.post('/api/departments', isAuthenticated, async (req, res) => {
    try {
      const { name } = req.body;
      if (!name) {
        return res.status(400).json({ message: "Department name is required" });
      }
      const department = await storage.createDepartment({ name });
      res.json(department);
    } catch (error) {
      console.error("Error creating department:", error);
      res.status(500).json({ message: "Failed to create department" });
    }
  });

  app.put('/api/departments/:id', isAuthenticated, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { name } = req.body;
      if (!name) {
        return res.status(400).json({ message: "Department name is required" });
      }
      const department = await storage.updateDepartment(id, { name });
      res.json(department);
    } catch (error) {
      console.error("Error updating department:", error);
      res.status(500).json({ message: "Failed to update department" });
    }
  });

  // Lead names management endpoints
  app.post('/api/lead-names', isAuthenticated, async (req, res) => {
    try {
      const { name } = req.body;
      if (!name) {
        return res.status(400).json({ message: "Lead name is required" });
      }
      await storage.createLeadName(name);
      res.json({ message: "Lead name added successfully" });
    } catch (error) {
      console.error("Error creating lead name:", error);
      res.status(500).json({ message: "Failed to add lead name" });
    }
  });

  app.delete('/api/lead-names/:name', async (req, res) => {
    try {
      const name = decodeURIComponent(req.params.name);
      await storage.deleteLeadName(name);
      res.json({ message: "Lead name deleted successfully" });
    } catch (error) {
      console.error("Error deleting lead name:", error);
      res.status(500).json({ message: "Failed to delete lead name" });
    }
  });

  // Email recipient routes
  app.get('/api/email-recipients', isAuthenticated, async (req, res) => {
    try {
      const recipients = await storage.getEmailRecipients();
      res.json(recipients);
    } catch (error) {
      console.error('Error fetching email recipients:', error);
      res.status(500).json({ error: 'Failed to fetch email recipients' });
    }
  });

  app.post('/api/email-recipients', isAuthenticated, async (req, res) => {
    try {
      const recipient = await storage.createEmailRecipient(req.body);
      res.status(201).json(recipient);
    } catch (error) {
      console.error('Error creating email recipient:', error);
      if ((error as Error).message.includes('unique')) {
        res.status(400).json({ error: 'Email address already exists' });
      } else {
        res.status(500).json({ error: 'Failed to create email recipient' });
      }
    }
  });

  app.put('/api/email-recipients/:id', isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const recipient = await storage.updateEmailRecipient(id, req.body);
      res.json(recipient);
    } catch (error) {
      console.error('Error updating email recipient:', error);
      res.status(500).json({ error: 'Failed to update email recipient' });
    }
  });

  app.delete('/api/email-recipients/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteEmailRecipient(id);
      res.status(204).send();
    } catch (error) {
      console.error('Error deleting email recipient:', error);
      res.status(500).json({ error: 'Failed to delete email recipient' });
    }
  });

  app.get('/api/email-recipients/active', isAuthenticated, async (req, res) => {
    try {
      const recipients = await storage.getActiveEmailRecipients();
      res.json(recipients);
    } catch (error) {
      console.error('Error fetching active email recipients:', error);
      res.status(500).json({ error: 'Failed to fetch active email recipients' });
    }
  });

  // Send meeting summary email
  app.post('/api/send-meeting-summary', isAuthenticated, async (req: any, res) => {
    try {
      const { meetingDate, recipientIds } = req.body;
      const userId = req.user.claims.sub;
      
      if (!meetingDate || !recipientIds || !Array.isArray(recipientIds)) {
        return res.status(400).json({ error: 'Meeting date and recipient IDs are required' });
      }

      // Get recipient emails
      const allRecipients = await storage.getEmailRecipients();
      const selectedRecipients = allRecipients.filter(r => recipientIds.includes(r.id));
      const recipientEmails = selectedRecipients.map(r => r.email);

      if (recipientEmails.length === 0) {
        return res.status(400).json({ error: 'No valid recipients found' });
      }

      const result = await sendMeetingSummary(meetingDate, recipientEmails);
      
      if (result) {
        res.json({ success: true, message: 'Meeting summary sent successfully' });
      } else {
        res.status(500).json({ error: 'Failed to send meeting summary' });
      }
    } catch (error) {
      console.error('Error sending meeting summary:', error);
      res.status(500).json({ error: 'Failed to send meeting summary' });
    }
  });

  // Email logs
  app.get('/api/email-logs', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const logs = await storage.getEmailLogs(userId);
      res.json(logs);
    } catch (error) {
      console.error('Error fetching email logs:', error);
      res.status(500).json({ error: 'Failed to fetch email logs' });
    }
  });

  // Meeting summary endpoints
  app.post('/api/export-meeting-summary', isAuthenticated, async (req, res) => {
    try {
      const { date } = req.body;
      const items = await storage.getCriticalItemsByCreatedDate(date);
      
      // Simple CSV export for now (can be enhanced to Excel later)
      const csvContent = generateCSV(items);
      
      res.setHeader('Content-Disposition', `attachment; filename=meeting-summary-${date}.csv`);
      res.setHeader('Content-Type', 'text/csv');
      res.send(csvContent);
    } catch (error) {
      console.error('Error exporting meeting summary:', error);
      res.status(500).json({ message: 'Failed to export meeting summary' });
    }
  });

  app.post('/api/send-meeting-summary', isAuthenticated, async (req, res) => {
    try {
      const { date, recipientIds } = req.body;
      const items = await storage.getCriticalItemsByCreatedDate(date);
      const recipients = await storage.getEmailRecipientsByIds(recipientIds);
      
      if (!recipients || recipients.length === 0) {
        return res.status(400).json({ message: 'No valid recipients found' });
      }
      
      // Generate HTML content for email
      const htmlContent = generateMeetingSummaryHTML(items, date);
      
      // Send email to each recipient using nodemailer directly
      const transporter = nodemailer.createTransport({
        service: 'gmail', // This can be configured based on email provider
        auth: {
          user: process.env.EMAIL_USER || 'test@example.com',
          pass: process.env.EMAIL_PASSWORD || 'password'
        }
      });

      for (const recipient of recipients) {
        await transporter.sendMail({
          from: process.env.EMAIL_USER || 'noreply@company.com',
          to: recipient.email,
          subject: `Daily Meeting Summary - ${date}`,
          html: htmlContent,
        });
      }
      
      res.json({ message: 'Meeting summary sent successfully' });
    } catch (error) {
      console.error('Error sending meeting summary:', error);
      res.status(500).json({ message: 'Failed to send meeting summary' });
    }
  });

  // Additional API routes can be added here
  
  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({ 
      status: 'ok', 
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development'
    });
  });

  // Handle 404 for API routes specifically - this must be after all API routes
  app.all('/api/*', (req, res) => {
    res.status(404).json({ 
      error: 'API endpoint not found',
      path: req.path,
      method: req.method,
      message: `${req.method} ${req.path} not found`
    });
  });

  // For SPA routing in production, the catch-all will be handled by serveStatic in server/vite.ts
  // In development, Vite middleware handles the SPA routing

  const httpServer = createServer(app);
  return httpServer;
}
