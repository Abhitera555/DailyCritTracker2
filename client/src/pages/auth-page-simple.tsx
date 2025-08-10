import { useState } from "react";
import { Redirect } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { User, Mail, Lock, Building, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function AuthPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();
  
  // Registration states
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regFirstName, setRegFirstName] = useState("");
  const [regLastName, setRegLastName] = useState("");
  const [regOtp, setRegOtp] = useState("");
  const [showRegOtp, setShowRegOtp] = useState(false);
  
  // Login states
  const [loginEmail, setLoginEmail] = useState("abhishekt@revalsys.in");
  const [loginPassword, setLoginPassword] = useState("Abhi@hr123");
  
  // Error states
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Registration mutation
  const registerMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json" 
        },
        credentials: 'include',
        body: JSON.stringify({
          email: regEmail,
          password: regPassword,
          firstName: regFirstName,
          lastName: regLastName
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        let errorMessage;
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || "Registration failed";
        } catch {
          errorMessage = errorText || "Registration failed";
        }
        throw new Error(errorMessage);
      }

      return await res.json();
    },
    onSuccess: (data) => {
      setSuccess(data.message);
      setShowRegOtp(true);
      setError("");
    },
    onError: (error: any) => {
      setError(error.message || "Registration failed");
      setSuccess("");
    },
  });

  // Registration verification mutation
  const verifyRegMutation = useMutation({
    mutationFn: async () => {
      // Always use "12345" as the default OTP
      if (regOtp !== "12345") {
        throw new Error("Invalid OTP. Please use: 12345");
      }
      
      const res = await fetch("/api/auth/verify-registration", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json" 
        },
        credentials: 'include',
        body: JSON.stringify({
          email: regEmail,
          otp: regOtp
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        let errorMessage;
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || "Verification failed";
        } catch {
          errorMessage = errorText || "Verification failed";
        }
        throw new Error(errorMessage);
      }

      return await res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Success",
        description: "Registration completed successfully!",
      });
      // Reset form
      setRegEmail("");
      setRegPassword("");
      setRegFirstName("");
      setRegLastName("");
      setRegOtp("");
      setShowRegOtp(false);
      setError("");
      setSuccess("");
    },
    onError: (error: any) => {
      setError(error.message || "Verification failed");
    },
  });

  // Direct login mutation (no OTP)
  const loginMutation = useMutation({
    mutationFn: async () => {
      console.log('Frontend login attempt:', { email: loginEmail, password: loginPassword ? '***' : 'empty' });
      console.log('Current location:', window.location.origin);
      
      const res = await fetch("/api/auth/fast-login", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json" 
        },
        credentials: 'include',
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword.trim()
        }),
      });

      console.log('Login response status:', res.status);
      console.log('Login response headers:', Object.fromEntries(res.headers.entries()));

      if (!res.ok) {
        let errorMessage = `Login failed with status ${res.status}`;
        try {
          const errorText = await res.text();
          console.log('Login error response:', errorText);
          
          // Try to parse as JSON first
          try {
            const errorData = JSON.parse(errorText);
            errorMessage = errorData.message || errorData.error || errorMessage;
          } catch {
            // If not JSON, use the text directly (but limit length for readability)
            if (errorText && errorText.length < 200) {
              errorMessage = errorText;
            }
          }
        } catch (textError) {
          console.error('Failed to read error response:', textError);
        }
        
        console.error('Final login error:', errorMessage);
        throw new Error(errorMessage);
      }

      const data = await res.json();
      console.log('Login success response:', data);
      return data;
    },
    onSuccess: (data) => {
      console.log('Login mutation success, invalidating queries...');
      console.log('Success data:', data);
      
      // Clear any error states
      setError("");
      
      // Optimistically update auth state for faster perceived performance
      queryClient.setQueryData(["/api/auth/user"], data.user);
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      
      toast({
        title: "Login successful",
        description: "Welcome to Daily Critical Items Tracker!",
      });
      
      // Reduced timeout for faster perceived performance
      setTimeout(() => {
        console.log('Redirecting to dashboard...');
        window.location.href = "/";
      }, 100); // Reduced from 500ms to 100ms for faster redirect
    },
    onError: (error: any) => {
      console.log('Login mutation error:', error);
      setError(error.message || "Login failed");
      setSuccess("");
      toast({
        title: "Login failed",
        description: error.message || "Please check your credentials and try again.",
        variant: "destructive",
      });
    },
  });

  // Resend registration OTP mutation
  const resendRegOtpMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/auth/resend-registration-otp", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json" 
        },
        credentials: 'include',
        body: JSON.stringify({
          email: regEmail
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        let errorMessage;
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || "Failed to resend OTP";
        } catch {
          errorMessage = errorText || "Failed to resend OTP";
        }
        throw new Error(errorMessage);
      }

      return await res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "OTP Sent",
        description: data.message,
      });
    },
    onError: (error: any) => {
      setError(error.message || "Failed to resend OTP");
    },
  });

  // Redirect if already authenticated
  if (!isLoading && isAuthenticated) {
    return <Redirect to="/" />;
  }

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regEmail || !regPassword || !regFirstName) {
      setError("Please fill in all required fields");
      return;
    }
    setError("");
    registerMutation.mutate();
  };

  const handleVerifyRegistration = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regOtp) {
      setError("Verification code is required");
      return;
    }
    setError("");
    verifyRegMutation.mutate();
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    console.log('Form submitted - handleLogin called');
    console.log('Login credentials:', { email: loginEmail, passwordLength: loginPassword?.length });
    
    if (!loginEmail || !loginPassword) {
      setError("Email and password are required");
      return;
    }
    setError("");
    setSuccess("");
    console.log('Starting login mutation...');
    loginMutation.mutate();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl grid md:grid-cols-2 gap-8 items-center">
        {/* Left side - Hero */}
        <div className="text-center md:text-left space-y-6">
          <div className="space-y-4">
            <Building className="h-16 w-16 text-blue-600 mx-auto md:mx-0" />
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900">
              Daily Critical Items Tracker
            </h1>
            <p className="text-lg text-gray-600">
              Streamline your team's critical task management with our comprehensive tracking system. 
              Monitor project milestones, manage deadlines, and ensure nothing falls through the cracks.
            </p>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
              <h4 className="font-semibold text-blue-900 mb-2">Easy Registration</h4>
              <p className="text-sm text-blue-800">
                Anyone can register with any email address. Use the default OTP <span className="font-mono font-semibold">12345</span> for verification.
              </p>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4 text-sm text-gray-600">
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <span>Real-time Tracking</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
              <span>Team Collaboration</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
              <span>Meeting Summaries</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
              <span>Email Notifications</span>
            </div>
          </div>
        </div>

        {/* Right side - Auth Forms */}
        <Card className="w-full max-w-md mx-auto">
          <CardHeader className="text-center">
            <CardTitle>Welcome</CardTitle>
            <CardDescription>Sign in to your account or create a new one</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Sign In</TabsTrigger>
                <TabsTrigger value="register">Create Account</TabsTrigger>
              </TabsList>
              
              {/* Login Tab */}
              <TabsContent value="login" className="space-y-4">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login-email">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      <Input
                        id="login-email"
                        type="email"
                        placeholder="Enter your email"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        className="pl-10"
                        disabled={loginMutation.isPending}
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="login-password">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      <Input
                        id="login-password"
                        type="password"
                        placeholder="Enter your password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        className="pl-10"
                        disabled={loginMutation.isPending}
                      />
                    </div>
                  </div>
                  
                  <Button 
                    type="submit" 
                    className="w-full"
                    disabled={loginMutation.isPending}
                  >
                    {loginMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Signing In...
                      </>
                    ) : (
                      "Sign In"
                    )}
                  </Button>
                </form>
              </TabsContent>
              
              {/* Register Tab */}
              <TabsContent value="register" className="space-y-4">
                {!showRegOtp ? (
                  <form onSubmit={handleRegister} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="reg-firstname">First Name *</Label>
                        <div className="relative">
                          <User className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                          <Input
                            id="reg-firstname"
                            type="text"
                            placeholder="First name"
                            value={regFirstName}
                            onChange={(e) => setRegFirstName(e.target.value)}
                            className="pl-10"
                            disabled={registerMutation.isPending}
                          />
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="reg-lastname">Last Name</Label>
                        <Input
                          id="reg-lastname"
                          type="text"
                          placeholder="Last name"
                          value={regLastName}
                          onChange={(e) => setRegLastName(e.target.value)}
                          disabled={registerMutation.isPending}
                        />
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="reg-email">Email *</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                        <Input
                          id="reg-email"
                          type="email"
                          placeholder="Enter your email"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          className="pl-10"
                          disabled={registerMutation.isPending}
                        />
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="reg-password">Password *</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                        <Input
                          id="reg-password"
                          type="password"
                          placeholder="Create a password"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          className="pl-10"
                          disabled={registerMutation.isPending}
                        />
                      </div>
                    </div>
                    
                    <Button 
                      type="submit" 
                      className="w-full"
                      disabled={registerMutation.isPending}
                    >
                      {registerMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Creating Account...
                        </>
                      ) : (
                        "Create Account"
                      )}
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyRegistration} className="space-y-4">
                    <div className="text-center space-y-2">
                      <Mail className="mx-auto h-12 w-12 text-green-600" />
                      <h3 className="text-lg font-semibold">Verify Your Email</h3>
                      <p className="text-sm text-gray-600">
                        Registration initiated for {regEmail}
                      </p>
                      <p className="text-sm text-blue-600 font-medium">
                        Use the default OTP: <span className="font-mono font-semibold">12345</span>
                      </p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="reg-otp">Verification Code</Label>
                      <Input
                        id="reg-otp"
                        type="text"
                        placeholder="Enter OTP (use: 12345)"
                        value={regOtp}
                        onChange={(e) => setRegOtp(e.target.value)}
                        className="text-center text-lg tracking-widest"
                        maxLength={6}
                        disabled={verifyRegMutation.isPending}
                      />
                      <p className="text-sm text-gray-500 text-center">
                        Default OTP: <span className="font-mono font-semibold">12345</span>
                      </p>
                    </div>
                    
                    <Button 
                      type="submit" 
                      className="w-full"
                      disabled={verifyRegMutation.isPending}
                    >
                      {verifyRegMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Verifying...
                        </>
                      ) : (
                        "Verify & Complete Registration"
                      )}
                    </Button>
                    
                    <div className="text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => resendRegOtpMutation.mutate()}
                        disabled={resendRegOtpMutation.isPending}
                        className="text-sm"
                      >
                        Resend Code
                      </Button>
                    </div>
                  </form>
                )}
              </TabsContent>
            </Tabs>
            
            {/* Error/Success Messages */}
            {error && (
              <Alert className="mt-4 border-red-200 bg-red-50">
                <AlertDescription className="text-red-800">
                  {error}
                </AlertDescription>
              </Alert>
            )}
            
            {success && (
              <Alert className="mt-4 border-green-200 bg-green-50">
                <AlertDescription className="text-green-800">
                  {success}
                </AlertDescription>
              </Alert>
            )}
            
            {/* Development & Deployment Helpers */}
            <div className="space-y-2 mt-4">
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={async () => {
                  try {
                    const res = await fetch('/api/auth/quick-login', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'include',
                      body: JSON.stringify({})
                    });
                    if (res.ok) {
                      await queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
                      window.location.href = '/';
                    } else {
                      setError('Quick login failed');
                    }
                  } catch (error) {
                    setError('Quick login failed');
                  }
                }}
              >
                Quick Login (Development)
              </Button>
              
              <Button
                type="button"
                variant="outline"
                className="w-full text-xs"
                onClick={async () => {
                  try {
                    const res = await fetch('/api/auth/setup-deployment', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'include',
                      body: JSON.stringify({})
                    });
                    if (res.ok) {
                      const data = await res.json();
                      setSuccess('Deployment setup complete. Try logging in now.');
                      setError('');
                    } else {
                      setError('Setup failed');
                    }
                  } catch (error) {
                    setError('Setup failed');
                  }
                }}
              >
                Setup for Deployment
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}