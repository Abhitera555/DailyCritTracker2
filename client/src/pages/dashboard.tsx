import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Calendar, Users, TrendingUp, CheckCircle, User } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { MeetingWorkflowPanel } from '@/components/critical-items/meeting-workflow-panel';

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedLead, setSelectedLead] = useState<string | null>(null);

  const { data: stats, error: statsError } = useQuery({
    queryKey: ['/api/stats'],
    retry: false,
  });

  const { data: todayItems, error: itemsError } = useQuery({
    queryKey: ['/api/critical-items', { date: selectedDate }],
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
    if (!todayItems || !leadNames) return [];
    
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      <div className="flex h-screen">
        {/* Left Side - Main Dashboard */}
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Header Section */}
            <div className="text-center space-y-4">
              <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">
                Daily Meeting Dashboard
              </h1>
              
              {/* Date Selector */}
              <div className="flex items-center justify-center space-x-3">
                <Calendar className="h-5 w-5 text-purple-600" />
                <label className="text-lg font-medium text-slate-700">Meeting Date:</label>
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-48 bg-white shadow-sm"
                />
              </div>
              
              <p className="text-slate-600">
                Select a lead to add critical items for {new Date(selectedDate).toLocaleDateString()}
              </p>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-0 shadow-lg">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-blue-100 flex items-center">
                    <Calendar className="mr-2 h-4 w-4" />
                    Today's Items
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.todayItems || 0}</div>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-orange-500 to-red-500 text-white border-0 shadow-lg">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-orange-100 flex items-center">
                    <TrendingUp className="mr-2 h-4 w-4" />
                    High Priority
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.highPriority || 0}</div>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-green-500 to-emerald-500 text-white border-0 shadow-lg">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-green-100 flex items-center">
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Completed
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats?.completed || 0}</div>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-purple-500 to-indigo-500 text-white border-0 shadow-lg">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-purple-100 flex items-center">
                    <Users className="mr-2 h-4 w-4" />
                    Active Leads
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{leadStats.filter(ls => ls.hasItems).length}</div>
                </CardContent>
              </Card>
            </div>

            {/* Lead List */}
            <Card className="shadow-xl border-0 bg-white/70 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="flex items-center text-xl">
                  <Users className="mr-3 h-5 w-5 text-purple-600" />
                  Lead Status for {new Date(selectedDate).toLocaleDateString()}
                </CardTitle>
                <CardDescription>
                  Click on a lead to add critical items. Green = All completed, Orange = In progress, Gray = No items
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {leadStats.map((lead) => (
                    <div
                      key={lead.leadName}
                      onClick={() => setSelectedLead(lead.leadName)}
                      className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 hover:shadow-lg ${
                        selectedLead === lead.leadName
                          ? 'border-purple-400 bg-purple-50'
                          : lead.allCompleted 
                          ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-green-200 hover:border-green-300'
                          : lead.hasItems
                          ? 'bg-gradient-to-r from-orange-50 to-yellow-50 border-orange-200 hover:border-orange-300'
                          : 'bg-gradient-to-r from-slate-50 to-gray-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className={`w-4 h-4 rounded-full ${
                            lead.allCompleted 
                              ? 'bg-green-500'
                              : lead.hasItems
                              ? 'bg-orange-500'
                              : 'bg-slate-300'
                          }`} />
                          <User className="h-4 w-4 text-slate-600" />
                          <h3 className="font-semibold text-slate-800 text-lg">{lead.leadName}</h3>
                        </div>
                        
                        <div className="flex items-center space-x-3">
                          {lead.hasItems && (
                            <div className="text-sm text-slate-600">
                              <span className="font-medium text-green-600">{lead.completed}</span> completed, 
                              <span className="font-medium text-orange-600 ml-1">{lead.pending}</span> pending
                            </div>
                          )}
                          <Badge 
                            variant="outline" 
                            className={`${
                              lead.allCompleted 
                                ? 'bg-green-100 text-green-700 border-green-300'
                                : lead.hasItems
                                ? 'bg-orange-100 text-orange-700 border-orange-300'
                                : 'bg-slate-100 text-slate-600 border-slate-300'
                            } px-3 py-1`}
                          >
                            {lead.total} items
                          </Badge>
                          {selectedLead === lead.leadName && (
                            <Badge className="bg-purple-100 text-purple-700 border-purple-300">
                              Selected
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                
                {leadStats.length === 0 && (
                  <div className="text-center py-8 text-slate-500">
                    <Users className="mx-auto h-12 w-12 text-slate-300 mb-3" />
                    <p>No leads available. Please add lead names in the Masters section.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Right Side - Add Critical Item Panel */}
        <div className="w-96 bg-white border-l border-slate-200 shadow-xl">
          <MeetingWorkflowPanel 
            selectedDate={selectedDate}
            selectedLead={selectedLead}
            onLeadChange={setSelectedLead}
          />
        </div>
      </div>
    </div>
  );
}
