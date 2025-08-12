import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Mail, Lock, CheckCircle } from "lucide-react";
import revalsysLogo from "@assets/logo-2_1754996505632.jpg";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { Redirect } from "wouter";

export default function AuthPageRevalsys() {
  const { isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();
  
  // Login states - Pre-filled with Revalsys credentials
  const [loginEmail, setLoginEmail] = useState("abhishekt@revalsys.in");
  const [loginPassword, setLoginPassword] = useState("Abhi@hr123");
  
  // Error states
  const [error, setError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Direct login mutation using ultra-fast endpoint
  const loginMutation = useMutation({
    mutationFn: async () => {
      console.log("Form submitted - handleLogin called");
      console.log("Login credentials:", { email: loginEmail, passwordLength: loginPassword.length });
      console.log("Starting login mutation...");
      console.log("Frontend login attempt:", { email: loginEmail, password: "***" });
      console.log("Current location:", window.location.href);

      const res = await apiRequest("POST", "/api/auth/fast-login", {
        email: loginEmail,
        password: loginPassword
      });

      console.log("Login response status:", res.status);
      console.log("Login response headers:", Object.fromEntries(res.headers.entries()));
      
      const data = await res.json();
      console.log("Login success response:", data);
      return data;
    },
    onSuccess: (data) => {
      console.log("Login mutation success, invalidating queries...");
      console.log("Success data:", data);
      
      // Refresh auth state
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      
      // Show success message
      toast({
        title: "Welcome to CriticalTrack!",
        description: "Successfully logged in to Revalsys system.",
      });

      // Redirect to dashboard
      console.log("Redirecting to dashboard...");
      setTimeout(() => {
        window.location.href = "/";
      }, 100); // Ultra-fast redirect
    },
    onError: (error: any) => {
      console.error("Login error:", error);
      setError(error.message || "Login failed");
      toast({
        title: "Login Failed",
        description: error.message || "Please check your credentials and try again.",
        variant: "destructive",
      });
    },
  });

  // Redirect if already authenticated
  if (!isLoading && isAuthenticated) {
    return <Redirect to="/" />;
  }

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) {
      setError("Please enter email and password");
      return;
    }
    setError("");
    setIsLoggingIn(true);
    loginMutation.mutate();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        
        {/* Hero Section - Company Branding */}
        <div className="text-center lg:text-left space-y-8">
          <div className="space-y-6">
            <div className="flex items-center justify-center lg:justify-start space-x-4 mb-6">
              <img 
                src={revalsysLogo} 
                alt="Revalsys Logo" 
                className="w-16 h-16 rounded-full object-cover shadow-lg"
              />
              <div>
                <h2 className="text-3xl font-bold text-gray-800">Revalsys</h2>
                <p className="text-sm text-gray-600">Critical Items Tracker</p>
              </div>
            </div>
            
            <h1 className="text-4xl lg:text-6xl font-bold text-gray-900">
              Welcome to
              <span className="block text-blue-600">CriticalTrack</span>
            </h1>
            <p className="text-xl text-gray-600">
              Your team's comprehensive solution for daily critical items tracking and meeting management
            </p>
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center space-x-3">
              <CheckCircle className="w-6 h-6 text-green-600" />
              <span className="text-gray-700 text-lg">Real-time project tracking & collaboration</span>
            </div>
            <div className="flex items-center space-x-3">
              <CheckCircle className="w-6 h-6 text-green-600" />
              <span className="text-gray-700 text-lg">Automated meeting summaries & email notifications</span>
            </div>
            <div className="flex items-center space-x-3">
              <CheckCircle className="w-6 h-6 text-green-600" />
              <span className="text-gray-700 text-lg">Comprehensive activities reporting & analytics</span>
            </div>
            <div className="flex items-center space-x-3">
              <CheckCircle className="w-6 h-6 text-green-600" />
              <span className="text-gray-700 text-lg">Secure authentication & data management</span>
            </div>
          </div>
        </div>

        {/* Login Form */}
        <Card className="w-full max-w-md mx-auto shadow-2xl border-0">
          <CardHeader className="text-center pb-6">
            <CardTitle className="text-3xl font-bold">Welcome Back</CardTitle>
            <CardDescription className="text-lg">
              Sign in to your Revalsys account
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-6">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              
              <div className="space-y-2">
                <Label htmlFor="login-email" className="text-sm font-medium">Revalsys Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                  <Input
                    id="login-email"
                    type="email"
                    placeholder="Enter your Revalsys email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="pl-12 h-12 text-lg"
                    disabled={loginMutation.isPending}
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="login-password" className="text-sm font-medium">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                  <Input
                    id="login-password"
                    type="password"
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="pl-12 h-12 text-lg"
                    disabled={loginMutation.isPending}
                  />
                </div>
              </div>
              
              <Button 
                type="submit" 
                className="w-full h-12 text-lg font-medium bg-blue-600 hover:bg-blue-700"
                disabled={loginMutation.isPending || isLoggingIn}
              >
                {loginMutation.isPending || isLoggingIn ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign In to Dashboard"
                )}
              </Button>
            </form>
          </CardContent>

          <CardFooter className="text-center pt-4">
            <div className="w-full">
              <p className="text-sm text-gray-600">
                Revalsys Team Access Only
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Contact IT support if you need assistance
              </p>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}