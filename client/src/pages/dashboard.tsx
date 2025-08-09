import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Calendar, Users, User, Plus } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header-fixed";
import NotificationBar from "@/components/layout/notification-bar";
import StatsCards from "@/components/critical-items/stats-cards";
import FiltersBar from "@/components/critical-items/filters-bar";
import ItemsTable from "@/components/critical-items/items-table";
import { MeetingWorkflowPanel } from '@/components/critical-items/meeting-workflow-panel';

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedLead, setSelectedLead] = useState<string | null>(null);
  const [showMeetingPanel, setShowMeetingPanel] = useState(false);
  const [tableFilters, setTableFilters] = useState({});
  
  const today = new Date().toISOString().split('T')[0];

  const { data: stats, error: statsError } = useQuery({
    queryKey: ['/api/stats'],
    retry: false,
  });

  const { data: todayItems, error: itemsError } = useQuery({
    queryKey: ['/api/critical-items', `date=${selectedDate}`],
    queryFn: () => fetch(`/api/critical-items?date=${selectedDate}`).then(res => res.json()),
    retry: false,
  });

  const { data: leadNames } = useQuery({
    queryKey: ['/api/lead-names'],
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

  const getLeadStats = () => {
    if (!Array.isArray(todayItems) || !Array.isArray(leadNames)) return [];
    
    return leadNames.map((leadName: string) => {
      const leadItems = todayItems.filter((item: any) => item.leadName === leadName);
      const completedItems = leadItems.filter((item: any) => item.status === 'completed');
      
      return {
        leadName,
        total: leadItems.length,
        completed: completedItems.length,
        pending: leadItems.length - completedItems.length,
        hasItems: leadItems.length > 0,
        allCompleted: leadItems.length > 0 && completedItems.length === leadItems.length
      };
    });
  };

  const leadStats = getLeadStats();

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
          <Header onAddItemClick={() => {
            setSelectedLead(null); // Clear selected lead so user has to choose
            setShowMeetingPanel(true);
          }} />
          
          {/* Meeting Workflow Section - NEW */}
          <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border-b border-purple-200 p-4">
            <div className="max-w-7xl mx-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">
                  Daily Meeting Workflow
                </h2>
                <div className="flex items-center space-x-4">
                  {/* Date Selector */}
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-5 w-5 text-purple-600" />
                    <label className="text-sm font-medium text-slate-700">Meeting Date:</label>
                    <Input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="w-40 bg-white shadow-sm"
                    />
                  </div>
                  <Button
                    onClick={() => setShowMeetingPanel(!showMeetingPanel)}
                    className="bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    {showMeetingPanel ? 'Hide Panel' : 'Show Lead Panel'}
                  </Button>
                </div>
              </div>
              
              {/* Lead Status Bar */}
              {Array.isArray(leadNames) && leadNames.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                  {leadStats.map((lead: any) => (
                    <div
                      key={lead.leadName}
                      onClick={() => {
                        setSelectedLead(lead.leadName);
                        setShowMeetingPanel(true);
                      }}
                      className={`p-3 rounded-lg border-2 cursor-pointer transition-all duration-200 hover:shadow-md ${
                        selectedLead === lead.leadName
                          ? 'border-purple-400 bg-purple-100'
                          : lead.allCompleted 
                          ? 'bg-green-50 border-green-200 hover:border-green-300'
                          : lead.hasItems
                          ? 'bg-orange-50 border-orange-200 hover:border-orange-300'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <div className={`w-3 h-3 rounded-full ${
                          lead.allCompleted 
                            ? 'bg-green-500'
                            : lead.hasItems
                            ? 'bg-orange-500'
                            : 'bg-slate-300'
                        }`} />
                        <span className="font-medium text-sm text-slate-800">{lead.leadName}</span>
                      </div>
                      <div className="mt-1 text-xs text-slate-600">
                        {lead.hasItems ? `${lead.completed}/${lead.total} done` : 'No items'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          
          {/* Content */}
          <main className="flex-1 overflow-y-auto p-6 bg-gradient-to-br from-slate-50/50 to-white/50">
            {/* Stats Cards */}
            <StatsCards stats={stats} />
            
            {/* Filters Bar */}
            <FiltersBar 
              defaultDate={selectedDate}
              onFiltersChange={(filters) => setTableFilters(filters)}
            />
            
            {/* Critical Items Table */}
            <ItemsTable 
              title="Critical Items" 
              defaultFilters={{ date: selectedDate, ...tableFilters }}
              showAddButton={false}
            />
          </main>
        </div>
      </div>
      
      {/* Meeting Panel - Overlay */}
      {showMeetingPanel && (
        <div 
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center"
          onClick={(e) => {
            // Close when clicking on backdrop
            if (e.target === e.currentTarget) {
              setShowMeetingPanel(false);
              setSelectedLead(null);
            }
          }}
        >
          <div className="bg-white rounded-lg shadow-xl w-96 h-[80vh] overflow-hidden relative">
            {/* Close button X */}
            <button
              onClick={() => {
                setShowMeetingPanel(false);
                setSelectedLead(null);
              }}
              className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-800 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            
            <MeetingWorkflowPanel 
              selectedDate={selectedDate}
              selectedLead={selectedLead}
              onLeadChange={(lead) => {
                setSelectedLead(lead);
                if (!lead) setShowMeetingPanel(false);
              }}
            />
            <div className="p-4 border-t border-slate-200">
              <Button
                onClick={() => {
                  setShowMeetingPanel(false);
                  setSelectedLead(null);
                }}
                variant="outline"
                className="w-full"
              >
                Close Panel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
