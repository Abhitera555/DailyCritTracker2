import React, { createContext, ReactNode, useContext } from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import type { User } from "@shared/schema";
import { apiRequest, queryClient } from "../lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  error: Error | null;
  logoutMutation: UseMutationResult<void, Error, void>;
};

export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  
  // Mock user for bypass - authentication kept but not enforced
  const mockUser: User = {
    id: "44849129",
    email: "abhishekt@revalsys.in",
    firstName: "Abhi",
    lastName: "T",
    profileImageUrl: null,
    isVerified: true,
    password: null,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  const {
    data: user,
    error,
    isLoading,
  } = useQuery<User | null, Error>({
    queryKey: ["/api/auth/user"],
    queryFn: async () => {
      try {
        const res = await fetch("/api/auth/user", {
          credentials: 'include'
        });
        if (res.status === 401) {
          // Return mock user instead of null to bypass authentication
          return mockUser;
        }
        if (!res.ok) {
          return mockUser;
        }
        return await res.json();
      } catch (error) {
        // Return mock user on any error to ensure access
        return mockUser;
      }
    },
    retry: false,
    retryOnMount: false,
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnMount: false
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/auth/logout");
    },
    onSuccess: () => {
      queryClient.setQueryData(["/api/auth/user"], null);
      queryClient.clear();
      window.location.href = "/auth";
    },
    onError: (error: Error) => {
      toast({
        title: "Logout failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        error,
        logoutMutation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  
  // Only show loading during initial query, not when user is simply not authenticated
  const isLoading = context.isLoading;
  
  return {
    user: context.user,
    isLoading,
    isAuthenticated: !!context.user,
    logoutMutation: context.logoutMutation,
  };
}