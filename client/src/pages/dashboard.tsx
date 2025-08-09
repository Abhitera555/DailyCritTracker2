import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import NotificationBar from "@/components/layout/notification-bar";
import StatsCards from "@/components/critical-items/stats-cards";
import FiltersBar from "@/components/critical-items/filters-bar";
import ItemsTable from "@/components/critical-items/items-table";
import ImprovedAddEditModal from "@/components/critical-items/improved-add-edit-modal";

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  
  const today = new Date().toISOString().split('T')[0];

  const { data: stats, error: statsError } = useQuery({
    queryKey: ['/api/stats'],
    retry: false,
  });

  const { data: todayItems, error: itemsError } = useQuery({
    queryKey: ['/api/critical-items', `date=${today}`],
    queryFn: () => fetch(`/api/critical-items?date=${today}`).then(res => res.json()),
    retry: false,
  });

  // Handle unauthorized errors
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  useEffect(() => {
    if (statsError && isUnauthorizedError(statsError)) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }

    if (itemsError && isUnauthorizedError(itemsError)) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [statsError, itemsError, toast]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Notification Bar */}
      <NotificationBar items={Array.isArray(todayItems) ? todayItems : []} />
      
      <div className="flex h-screen bg-gradient-to-br from-slate-50 to-slate-100">
        {/* Sidebar */}
        <Sidebar />
        
        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Header */}
          <Header onAddItemClick={() => setIsAddModalOpen(true)} />
          
          {/* Content */}
          <main className="flex-1 overflow-y-auto p-6 bg-gradient-to-br from-slate-50/50 to-white/50">
            {/* Stats Cards */}
            <StatsCards stats={stats} />
            
            {/* Filters Bar */}
            <FiltersBar defaultDate={today} />
            
            {/* Critical Items Table */}
            <ItemsTable 
              title="Today's Critical Items (Including Pending from Previous Days)" 
              defaultFilters={{ date: today }}
              showAddButton={false}
            />
          </main>
        </div>
      </div>
      
      {/* Improved Add/Edit Modal */}
      <ImprovedAddEditModal 
        isOpen={isAddModalOpen} 
        onClose={() => setIsAddModalOpen(false)} 
        selectedDate={today}
      />
    </div>
  );
}
