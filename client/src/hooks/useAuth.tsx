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
  
  const {
    data: user,
    error,
    isLoading,
  } = useQuery<User | null, Error>({
    queryKey: ["/api/auth/user"],
    queryFn: async () => {
      console.log('AuthProvider - Fetching user auth state...');
      try {
        const res = await fetch("/api/auth/user", {
          credentials: 'include'
        });
        console.log('AuthProvider - User fetch response status:', res.status);
        if (res.status === 401) {
          console.log('AuthProvider - User not authenticated');
          return null;
        }
        if (!res.ok) {
          throw new Error(`HTTP error! status: ${res.status}`);
        }
        const userData = await res.json();
        console.log('AuthProvider - User authenticated:', userData);
        return userData;
      } catch (error) {
        console.log('AuthProvider - User fetch error:', error);
        return null;
      }
    },
    retry: false,
    retryOnMount: false,
    refetchOnWindowFocus: false,
    staleTime: 0, // Always check for fresh auth state
    gcTime: 0, // Don't cache auth responses
    refetchOnMount: true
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

  console.log('AuthProvider - Current auth state:', { user: user ?? null, isLoading });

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
  
  const isAuthenticated = !!context.user;
  console.log('useAuth hook - user:', context.user, 'isLoading:', context.isLoading, 'isAuthenticated:', isAuthenticated);
  
  return {
    ...context,
    isAuthenticated,
  };
}