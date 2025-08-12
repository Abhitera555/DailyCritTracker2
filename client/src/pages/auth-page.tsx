import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Mail, Lock, User, CheckCircle } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { Redirect } from "wouter";

export default function AuthPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("login");
  
  // Registration states
  const [regEmail, setRegEmail] = useState("@revalsys.in");
  const [regPassword, setRegPassword] = useState("");
  const [regFirstName, setRegFirstName] = useState("");
  const [regLastName, setRegLastName] = useState("");
  const [regOtp, setRegOtp] = useState("12345");
  const [showRegOtp, setShowRegOtp] = useState(false);
  
  // Login states
  const [loginEmail, setLoginEmail] = useState("abhishekt@revalsys.in");
  const [loginPassword, setLoginPassword] = useState("Abhi@hr123");
  const [loginOtp, setLoginOtp] = useState("");
  const [showLoginOtp, setShowLoginOtp] = useState(false);
  
  // Error states
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Registration mutation
  const registerMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/auth/register", {
        email: regEmail,
        password: regPassword,
        firstName: regFirstName,
        lastName: regLastName
      });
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
      const res = await apiRequest("POST", "/api/auth/verify-registration", {
        email: regEmail,
        otp: regOtp
      });
      return await res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Success",
        description: data.message,
      });
      // Refresh auth state
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      // User is now logged in, will redirect automatically
    },
    onError: (error: any) => {
      setError(error.message || "Verification failed");
    },
  });

  // Direct login mutation (no OTP)
  const loginMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/auth/login", {
        email: loginEmail,
        password: loginPassword
      });
      return await res.json();
    },
    onSuccess: (data) => {
      // Direct login successful, refresh auth state
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      window.location.href = "/";
    },
    onError: (error: any) => {
      setError(error.message || "Login failed");
      setSuccess("");
    },
  });

  // Login verification mutation (if OTP needed)
  const verifyLoginMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/auth/verify-login", {
        email: loginEmail,
        otp: loginOtp
      });
      return await res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      window.location.href = "/";
    },
    onError: (error: any) => {
      setError(error.message || "Verification failed");
    },
  });

  // Resend OTP mutations
  const resendRegOtpMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/auth/resend-registration-otp", {
        email: regEmail
      });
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

  const resendLoginOtpMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/auth/resend-login-otp", {
        email: loginEmail
      });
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
      setError("Please enter the OTP");
      return;
    }
    verifyRegMutation.mutate();
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) {
      setError("Please enter email and password");
      return;
    }
    setError("");
    loginMutation.mutate();
  };

  const handleVerifyLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginOtp) {
      setError("Please enter the OTP");
      return;
    }
    verifyLoginMutation.mutate();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        
        {/* Hero Section */}
        <div className="text-center lg:text-left space-y-6">
          <div className="space-y-4">
            <h1 className="text-4xl lg:text-5xl font-bold text-gray-900">
              Critical Items Tracker
            </h1>
            <p className="text-xl text-gray-600">
              Streamline your daily critical items tracking and team collaboration
            </p>
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center space-x-3">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <span className="text-gray-700">Real-time project tracking</span>
            </div>
            <div className="flex items-center space-x-3">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <span className="text-gray-700">Team collaboration tools</span>
            </div>
            <div className="flex items-center space-x-3">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <span className="text-gray-700">Secure email-based authentication</span>
            </div>
          </div>
        </div>

        {/* Auth Form */}
        <Card className="w-full max-w-md mx-auto shadow-xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Welcome</CardTitle>
            <CardDescription>
              Sign in to your account or create a new one
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Login</TabsTrigger>
                <TabsTrigger value="register">Register</TabsTrigger>
              </TabsList>
              
              {/* Login Tab */}
              <TabsContent value="login" className="space-y-4">
                {!showLoginOtp ? (
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="login-email">Email</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                        <Input
                          id="login-email"
                          type="email"
                          placeholder="Enter your Revalsys email"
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
                ) : (
                  <form onSubmit={handleVerifyLogin} className="space-y-4">
                    <div className="text-center space-y-2">
                      <Mail className="mx-auto h-12 w-12 text-blue-600" />
                      <h3 className="text-lg font-semibold">Check Your Email</h3>
                      <p className="text-sm text-gray-600">
                        We've sent a verification code to {loginEmail}
                      </p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="login-otp">Verification Code</Label>
                      <Input
                        id="login-otp"
                        type="text"
                        placeholder="Enter 6-digit code"
                        value={loginOtp}
                        onChange={(e) => setLoginOtp(e.target.value)}
                        className="text-center text-lg tracking-widest"
                        maxLength={6}
                        disabled={verifyLoginMutation.isPending}
                      />
                    </div>
                    
                    <Button 
                      type="submit" 
                      className="w-full"
                      disabled={verifyLoginMutation.isPending}
                    >
                      {verifyLoginMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Verifying...
                        </>
                      ) : (
                        "Verify & Login"
                      )}
                    </Button>
                    
                    <div className="text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => resendLoginOtpMutation.mutate()}
                        disabled={resendLoginOtpMutation.isPending}
                        className="text-sm"
                      >
                        Resend Code
                      </Button>
                    </div>
                  </form>
                )}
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
                        We've sent a verification code to {regEmail}
                      </p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="reg-otp">Verification Code</Label>
                      <Input
                        id="reg-otp"
                        type="text"
                        placeholder="Enter 6-digit code"
                        value={regOtp}
                        onChange={(e) => setRegOtp(e.target.value)}
                        className="text-center text-lg tracking-widest"
                        maxLength={6}
                        disabled={verifyRegMutation.isPending}
                      />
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
            
            {/* Quick Login Button for Development */}
            <Button
              type="button"
              variant="secondary"
              className="w-full mt-4"
              onClick={async () => {
                try {
                  const res = await fetch('/api/auth/quick-login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({})
                  });
                  if (res.ok) {
                    // Force refresh auth state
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
            
            {success && (
              <Alert className="mt-4 border-green-200 bg-green-50">
                <AlertDescription className="text-green-800">
                  {success}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}