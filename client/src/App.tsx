import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth.tsx";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import CriticalItems from "@/pages/critical-items";
import History from "@/pages/history";
import Masters from "@/pages/masters";
import MeetingSummary from "@/pages/meeting-summary";
import ItemDetails from "@/pages/item-details";
import ActivitiesReport from "@/pages/activities-report";
import AuthPageRevalsys from "@/pages/auth-page-revalsys";
import NotFound from "@/pages/not-found";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  // Show loading screen during initial authentication check
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-gray-600">Loading application...</p>
        </div>
      </div>
    );
  }

  return (
    <Switch>
      {!isAuthenticated ? (
        <>
          <Route path="/auth" component={AuthPageRevalsys} />
          <Route path="/" component={AuthPageRevalsys} />
          <Route component={AuthPageRevalsys} />
        </>
      ) : (
        <>
          <Route path="/" component={Dashboard} />
          <Route path="/items" component={CriticalItems} />
          <Route path="/items/:filter/:date?" component={ItemDetails} />
          <Route path="/activities-report" component={ActivitiesReport} />
          <Route path="/history" component={History} />
          <Route path="/masters" component={Masters} />
          <Route path="/meeting-summary" component={MeetingSummary} />
          <Route path="/auth" component={Dashboard} />
        </>
      )}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
