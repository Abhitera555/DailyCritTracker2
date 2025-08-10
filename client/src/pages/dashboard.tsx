import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest } from "@/lib/queryClient";
import { Calendar, Users, User, Plus, Send, Target, CheckCircle, Clock, AlertTriangle, Edit3, Save, X } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header-fixed";
import NotificationBar from "@/components/layout/notification-bar";
import StatsCards from "@/components/critical-items/stats-cards";
import ItemsTable from "@/components/critical-items/items-table";
import { MeetingWorkflowPanel } from '@/components/critical-items/meeting-workflow-panel';
import SendMeetingSummary from "@/components/email/send-meeting-summary";

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedLead, setSelectedLead] = useState<string | null>(null);
  const [showMeetingPanel, setShowMeetingPanel] = useState(false);
  const [tableFilters, setTableFilters] = useState({});
  const [sidebarFilters, setSidebarFilters] = useState({
    highPriority: false,
    myItems: false,
    overdue: false,
  });
  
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

  // Authentication bypassed - no unauthorized error handling needed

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
      // Filter items created today for this lead (not carried forward items)
      const leadItems = todayItems.filter((item: any) => {
        if (item.leadName !== leadName) return false;
        
        // Check if item was created today (not a carry-forward from previous days)
        if (!item.createdAt) return false;
        const itemCreatedDate = new Date(item.createdAt).toISOString().split('T')[0];
        const today = selectedDate;
        
        return itemCreatedDate === today;
      });
      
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
    <div className="min-h-screen bg-white">
      {/* Notification Bar */}
      <NotificationBar items={Array.isArray(todayItems) ? todayItems : []} />
      
      <div className="flex h-screen bg-white">
        {/* Sidebar */}
        <Sidebar 
          onFilterChange={setSidebarFilters} 
          activeFilters={sidebarFilters}
        />
        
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
                  
                  {/* TODAY'S SUMMARY BUTTON - PROMINENT IN HEADER */}
                  <Link href={`/meeting-summary?date=${selectedDate}`}>
                    <Button 
                      size="lg" 
                      className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-8 py-3 text-lg font-bold rounded-full shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 animate-pulse"
                    >
                      <Calendar className="h-5 w-5 mr-3" />
                      {selectedDate === today ? "TODAY'S SUMMARY" : "MEETING SUMMARY"}
                    </Button>
                  </Link>
                  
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
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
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
            {/* Enhanced Dashboard Header */}
            <div className="mb-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <img 
                    src="https://www.revalsys.com/images/revalsys-logo.png" 
                    alt="Revalsys Logo" 
                    className="h-12 w-auto"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <div>
                    <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                      Daily Critical Items Tracking
                    </h1>
                    <p className="text-gray-600 mt-1">
                      Meeting Date: {new Date(selectedDate).toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <SendMeetingSummary meetingDate={selectedDate} />
                </div>
              </div>
            </div>



            {/* Stats Overview */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              <Card 
                className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => window.location.href = `/items/total/${selectedDate}`}
              >
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-blue-600">Total Items</p>
                      <p className="text-3xl font-bold text-blue-900">{todayItems?.length || 0}</p>
                    </div>
                    <Target className="h-8 w-8 text-blue-500" />
                  </div>
                </CardContent>
              </Card>
              
              <Card 
                className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => window.location.href = `/items/completed/${selectedDate}`}
              >
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-green-600">Completed</p>
                      <p className="text-3xl font-bold text-green-900">
                        {todayItems?.filter((item: any) => item.status === 'completed').length || 0}
                      </p>
                    </div>
                    <CheckCircle className="h-8 w-8 text-green-500" />
                  </div>
                </CardContent>
              </Card>
              
              <Card 
                className="bg-gradient-to-br from-orange-50 to-amber-50 border-orange-200 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => window.location.href = `/items/pending/${selectedDate}`}
              >
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-orange-600">Pending</p>
                      <p className="text-3xl font-bold text-orange-900">
                        {todayItems?.filter((item: any) => item.status === 'pending').length || 0}
                      </p>
                    </div>
                    <Clock className="h-8 w-8 text-orange-500" />
                  </div>
                </CardContent>
              </Card>
              
              <Card 
                className="bg-gradient-to-br from-red-50 to-rose-50 border-red-200 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => window.location.href = `/items/high-priority/${selectedDate}`}
              >
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-red-600">High Priority</p>
                      <p className="text-3xl font-bold text-red-900">
                        {todayItems?.filter((item: any) => ['high', 'critical'].includes(item.criticalityLevel)).length || 0}
                      </p>
                    </div>
                    <AlertTriangle className="h-8 w-8 text-red-500" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Critical Items Table */}
            <ItemsTable 
              title="Critical Items" 
              defaultFilters={{ 
                date: selectedDate,
                ...sidebarFilters
              }}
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
          <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl h-[90vh] overflow-hidden relative">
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
