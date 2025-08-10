import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { FileDown, Mail, Calendar, Users, CheckCircle, Clock, AlertTriangle, ArrowLeft, CalendarIcon, BarChart3, History, List, Edit, Trash2 } from "lucide-react";
import { Link, useLocation } from "wouter";
import ImprovedAddEditModal from "@/components/critical-items/improved-add-edit-modal";

interface CriticalItem {
  id: number;
  leadName: string;
  description: string;
  projectName: string;
  whatIsDone: string;
  whatIsPending: string;
  startDate: string;
  completionDate: string | null;
  resourceRequirement: string;
  status: 'pending' | 'in-progress' | 'completed' | 'on-hold';
  criticalityLevel: 'low' | 'medium' | 'high';
  createdAt: string;
}

interface LeadReport {
  leadName: string;
  items: CriticalItem[];
  totalItems: number;
  completed: number;
  pending: number;
  highPriority: number;
}

interface EmailRecipient {
  id: number;
  name: string;
  email: string;
  isActive: boolean;
}

export default function MeetingSummary() {
  // Get date from URL parameter or default to today
  const urlParams = new URLSearchParams(window.location.search);
  const dateParam = urlParams.get('date');
  const [selectedDate, setSelectedDate] = useState(dateParam || new Date().toISOString().split('T')[0]);
  const [selectedRecipients, setSelectedRecipients] = useState<number[]>([]);
  const [isEmailDialogOpen, setIsEmailDialogOpen] = useState(false);
  const [activeView, setActiveView] = useState<'daily' | 'lead-report' | 'all-items'>('daily');
  const [editingItem, setEditingItem] = useState<CriticalItem | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Handle date change
  const handleDateChange = (newDate: string) => {
    setSelectedDate(newDate);
    // Update URL without page reload
    const url = new URL(window.location.href);
    url.searchParams.set('date', newDate);
    window.history.pushState({}, '', url);
    // Trigger query refetch
    queryClient.invalidateQueries({ queryKey: ['/api/meeting-summary', newDate] });
    queryClient.invalidateQueries({ queryKey: ['/api/lead-report', newDate] });
  };

  // Fetch data based on active view
  const { data: criticalItems = [], isLoading } = useQuery({
    queryKey: [activeView === 'daily' ? '/api/meeting-summary' : activeView === 'lead-report' ? '/api/lead-report' : '/api/all-items', selectedDate],
    queryFn: async () => {
      let endpoint = '';
      if (activeView === 'daily') {
        endpoint = `/api/meeting-summary/${selectedDate}`;
      } else if (activeView === 'lead-report') {
        endpoint = `/api/lead-report/${selectedDate}`;
      } else {
        endpoint = '/api/all-items';
      }
      const response = await fetch(endpoint);
      if (!response.ok) throw new Error('Failed to fetch data');
      return response.json();
    },
  });

  // Fetch email recipients
  const { data: emailRecipients = [] } = useQuery<EmailRecipient[]>({
    queryKey: ['/api/email-recipients'],
  });

  // Export to Excel mutation
  const exportMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/export-meeting-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: selectedDate }),
      });
      
      if (!response.ok) throw new Error('Export failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `meeting-summary-${selectedDate}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Meeting summary exported successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to export meeting summary",
        variant: "destructive",
      });
    },
  });

  // Send email mutation
  const sendEmailMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('/api/send-meeting-summary', 'POST', {
        meetingDate: selectedDate,
        recipientIds: selectedRecipients,
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Meeting summary sent successfully",
      });
      setIsEmailDialogOpen(false);
      setSelectedRecipients([]);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to send meeting summary",
        variant: "destructive",
      });
    },
  });

  const handleRecipientToggle = (recipientId: number, checked: boolean) => {
    if (checked) {
      setSelectedRecipients(prev => [...prev, recipientId]);
    } else {
      setSelectedRecipients(prev => prev.filter(id => id !== recipientId));
    }
  };

  const handleSendEmail = () => {
    sendEmailMutation.mutate();
  };

  // Delete critical item mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest(`/api/critical-items/${id}`, 'DELETE');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/all-items'] });
      toast({
        title: "Success",
        description: "Critical item deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete critical item",
        variant: "destructive",
      });
    },
  });

  const handleEditItem = (item: CriticalItem) => {
    setEditingItem(item);
    setIsEditModalOpen(true);
  };

  const handleDeleteItem = (id: number) => {
    if (confirm("Are you sure you want to delete this critical item?")) {
      deleteMutation.mutate(id);
    }
  };

  const handleCloseEditModal = () => {
    setIsEditModalOpen(false);
    setEditingItem(null);
    // Refresh the data
    queryClient.invalidateQueries({ queryKey: ['/api/all-items'] });
  };

  // Helper functions for badges
  const getStatusBadge = (status: string) => {
    const statusColors = {
      'completed': 'bg-green-100 text-green-800 border-green-200',
      'in-progress': 'bg-blue-100 text-blue-800 border-blue-200',
      'pending': 'bg-yellow-100 text-yellow-800 border-yellow-200',
      'on-hold': 'bg-red-100 text-red-800 border-red-200',
    };
    
    return (
      <Badge className={`${statusColors[status as keyof typeof statusColors] || 'bg-gray-100 text-gray-800'} border`}>
        {status}
      </Badge>
    );
  };

  const getCriticalityBadge = (level: string) => {
    const levelColors = {
      'high': 'bg-red-100 text-red-800 border-red-200',
      'medium': 'bg-yellow-100 text-yellow-800 border-yellow-200',
      'low': 'bg-green-100 text-green-800 border-green-200',
    };
    
    return (
      <Badge className={`${levelColors[level as keyof typeof levelColors] || 'bg-gray-100 text-gray-800'} border`}>
        {level}
      </Badge>
    );
  };

  // Group items by lead name for daily view
  const groupedItems = activeView === 'daily' ? criticalItems.reduce((acc: Record<string, CriticalItem[]>, item: CriticalItem) => {
    if (!acc[item.leadName]) {
      acc[item.leadName] = [];
    }
    acc[item.leadName].push(item);
    return acc;
  }, {}) : {};

  // Calculate stats
  const totalItems = criticalItems?.length || 0;
  const completedItems = activeView === 'lead-report' 
    ? (criticalItems as LeadReport[])?.reduce((sum, lead) => sum + lead.completed, 0) || 0
    : criticalItems?.filter((item: any) => item.status === 'completed').length || 0;
  const pendingItems = activeView === 'lead-report'
    ? (criticalItems as LeadReport[])?.reduce((sum, lead) => sum + lead.pending, 0) || 0
    : criticalItems?.filter((item: any) => item.status !== 'completed').length || 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
      <div className="flex">
        {/* Sidebar */}
        <div className="w-64 bg-white shadow-lg min-h-screen">
          <div className="p-6">
            <h2 className="text-xl font-bold text-gray-800 mb-6">Reports</h2>
            <nav className="space-y-2">
              <button
                onClick={() => setActiveView('daily')}
                className={`w-full flex items-center px-4 py-3 rounded-lg transition-colors ${
                  activeView === 'daily'
                    ? 'bg-blue-500 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Calendar className="h-5 w-5 mr-3" />
                Daily Summary
              </button>
              <button
                onClick={() => setActiveView('lead-report')}
                className={`w-full flex items-center px-4 py-3 rounded-lg transition-colors ${
                  activeView === 'lead-report'
                    ? 'bg-blue-500 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <BarChart3 className="h-5 w-5 mr-3" />
                Lead Report
              </button>
              <button
                onClick={() => setActiveView('all-items')}
                className={`w-full flex items-center px-4 py-3 rounded-lg transition-colors ${
                  activeView === 'all-items'
                    ? 'bg-blue-500 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <List className="h-5 w-5 mr-3" />
                Critical Item List
              </button>
            </nav>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1">
          <div className="container mx-auto px-4 py-6">
            <div className="mb-6">
              {/* Back Button */}
              <Link href="/">
                <Button variant="outline" className="mb-4">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Dashboard
                </Button>
              </Link>
              
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-6">
                  <div>
                    <h1 className="text-3xl font-bold text-slate-800 flex items-center">
                      <Calendar className="mr-3 h-8 w-8 text-blue-600" />
                      Meeting Summary
                    </h1>
                    <p className="text-slate-600 mt-2">
                      {activeView === 'daily' 
                        ? `Daily critical items summary for ${format(new Date(selectedDate), 'MMMM dd, yyyy')}`
                        : activeView === 'lead-report'
                        ? `Comprehensive lead report for ${format(new Date(selectedDate), 'MMMM dd, yyyy')}`
                        : 'Complete list of all critical items with creation dates'
                      }
                    </p>
                  </div>
                  
                  {/* Date Picker */}
                  {(activeView === 'daily' || activeView === 'lead-report') && (
                    <div className="flex items-center space-x-3">
                      <div className="flex flex-col">
                        <label className="text-sm font-medium text-gray-700 mb-1">Select Date</label>
                        <div className="relative">
                          <CalendarIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                          <Input
                            type="date"
                            value={selectedDate}
                            onChange={(e) => handleDateChange(e.target.value)}
                            className="pl-10 bg-white border-2 border-blue-300 focus:border-blue-500 rounded-lg shadow-sm"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex space-x-3">
                  <Button
                    onClick={() => exportMutation.mutate()}
                    disabled={exportMutation.isPending || totalItems === 0}
                    variant="outline"
                    className="border-slate-300 hover:border-slate-400"
                  >
                    <FileDown className="h-4 w-4 mr-2" />
                    {exportMutation.isPending ? "Exporting..." : "Export to Excel"}
                  </Button>
                  {activeView === 'daily' && (
                    <Dialog open={isEmailDialogOpen} onOpenChange={setIsEmailDialogOpen}>
                      <DialogTrigger asChild>
                        <Button 
                          disabled={totalItems === 0}
                          className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"
                        >
                          <Mail className="h-4 w-4 mr-2" />
                          Send Email
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Send Meeting Summary</DialogTitle>
                          <DialogDescription>
                            Send the critical items summary for {format(new Date(selectedDate), 'MMMM dd, yyyy')} to selected team members via email.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <p className="text-sm text-gray-600">
                            Select recipients to send the meeting summary:
                          </p>
                          <div className="space-y-3 max-h-60 overflow-y-auto">
                            {emailRecipients?.filter((r: EmailRecipient) => r.isActive).map((recipient: EmailRecipient) => (
                              <div key={recipient.id} className="flex items-center space-x-3">
                                <Checkbox
                                  id={`recipient-${recipient.id}`}
                                  checked={selectedRecipients.includes(recipient.id)}
                                  onCheckedChange={(checked) => handleRecipientToggle(recipient.id, checked as boolean)}
                                />
                                <label
                                  htmlFor={`recipient-${recipient.id}`}
                                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                >
                                  {recipient.name} ({recipient.email})
                                </label>
                              </div>
                            ))}
                          </div>
                          <div className="flex justify-end space-x-2 pt-4">
                            <Button variant="outline" onClick={() => setIsEmailDialogOpen(false)}>
                              Cancel
                            </Button>
                            <Button
                              onClick={handleSendEmail}
                              disabled={sendEmailMutation.isPending || selectedRecipients.length === 0}
                              className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"
                            >
                              {sendEmailMutation.isPending ? "Sending..." : "Send Email"}
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  )}
                </div>
              </div>

              {/* Summary Stats */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <Card className="border-0 shadow-sm bg-white/60 backdrop-blur-sm">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Total Items</p>
                        <p className="text-2xl font-bold text-gray-900">{totalItems}</p>
                      </div>
                      <Users className="h-8 w-8 text-blue-500" />
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-0 shadow-sm bg-white/60 backdrop-blur-sm">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Completed</p>
                        <p className="text-2xl font-bold text-green-600">{completedItems}</p>
                      </div>
                      <CheckCircle className="h-8 w-8 text-green-500" />
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-0 shadow-sm bg-white/60 backdrop-blur-sm">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Pending</p>
                        <p className="text-2xl font-bold text-orange-600">{pendingItems}</p>
                      </div>
                      <Clock className="h-8 w-8 text-orange-500" />
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-0 shadow-sm bg-white/60 backdrop-blur-sm">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">
                          {activeView === 'daily' ? 'Leads' : activeView === 'lead-report' ? 'Leads' : 'Items'}
                        </p>
                        <p className="text-2xl font-bold text-purple-600">
                          {activeView === 'daily' ? Object.keys(groupedItems).length : 
                           activeView === 'lead-report' ? criticalItems.length : 
                           totalItems}
                        </p>
                      </div>
                      <BarChart3 className="h-8 w-8 text-purple-500" />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Data display */}
            {isLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-2 text-slate-600">Loading data...</p>
              </div>
            ) : criticalItems.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-slate-700 mb-2">No Data Available</h3>
                  <p className="text-slate-500">
                    {activeView === 'daily' 
                      ? `No critical items were created for ${format(new Date(selectedDate), 'MMMM dd, yyyy')}`
                      : activeView === 'lead-report'
                      ? `No leads have critical items for ${format(new Date(selectedDate), 'MMMM dd, yyyy')}`
                      : 'No critical items have been created yet'
                    }
                  </p>
                </CardContent>
              </Card>
            ) : activeView === 'lead-report' ? (
              // Lead Report View
              <div className="space-y-4">
                {(criticalItems as LeadReport[]).map((leadReport: LeadReport) => (
                  <Card key={leadReport.leadName} className="shadow-sm">
                    <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b">
                      <div className="flex justify-between items-center">
                        <CardTitle className="text-xl text-blue-900 flex items-center">
                          <Users className="h-6 w-6 mr-2" />
                          {leadReport.leadName}
                        </CardTitle>
                        <div className="flex space-x-4">
                          <div className="text-center">
                            <div className="text-2xl font-bold text-green-600">{leadReport.completed}</div>
                            <div className="text-sm text-gray-500">Completed</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-amber-600">{leadReport.pending}</div>
                            <div className="text-sm text-gray-500">Pending</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-red-600">{leadReport.highPriority}</div>
                            <div className="text-sm text-gray-500">High Priority</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-blue-600">{leadReport.totalItems}</div>
                            <div className="text-sm text-gray-500">Total Items</div>
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="p-0">
                      <div className="overflow-x-auto">
                        <table className="min-w-full">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Description</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Project</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Priority</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Created</th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-200">
                            {leadReport.items.map((item: CriticalItem) => (
                              <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                                <td className="px-4 py-3 text-sm text-gray-900">{item.description}</td>
                                <td className="px-4 py-3 text-sm text-gray-900">{item.projectName}</td>
                                <td className="px-4 py-3 text-sm">{getStatusBadge(item.status)}</td>
                                <td className="px-4 py-3 text-sm">{getCriticalityBadge(item.criticalityLevel)}</td>
                                <td className="px-4 py-3 text-sm text-gray-900">
                                  {item.createdAt ? format(new Date(item.createdAt), 'MMM dd, yyyy') : '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : activeView === 'all-items' ? (
              // All Items View
              <Card>
                <CardHeader className="bg-gradient-to-r from-slate-50 to-gray-50 border-b">
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-xl text-gray-900 flex items-center">
                      <List className="h-6 w-6 mr-2" />
                      Critical Item List ({totalItems} Total Items)
                    </CardTitle>
                    <div className="text-sm text-gray-500">
                      Complete history • {completedItems} completed • {pendingItems} pending • All dates included
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="min-w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Lead Name</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Critical Item</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Project</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">What's Done</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">What's Pending</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Priority</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Date Added by Lead</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {(criticalItems as CriticalItem[]).map((item: CriticalItem) => (
                          <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-4 py-3 text-sm font-medium text-gray-900">{item.leadName}</td>
                            <td className="px-4 py-3 text-sm text-gray-900">
                              <div className="max-w-xs truncate" title={item.description}>
                                {item.description}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-900">{item.projectName}</td>
                            <td className="px-4 py-3 text-sm text-gray-900">
                              <div className="max-w-xs truncate" title={item.whatIsDone}>
                                {item.whatIsDone || '-'}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-900">
                              <div className="max-w-xs truncate" title={item.whatIsPending}>
                                {item.whatIsPending || '-'}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm">{getStatusBadge(item.status)}</td>
                            <td className="px-4 py-3 text-sm">{getCriticalityBadge(item.criticalityLevel)}</td>
                            <td className="px-4 py-3 text-sm text-gray-900">
                              <div className="flex flex-col">
                                <span className="font-medium">{item.createdAt ? format(new Date(item.createdAt), 'MMM dd, yyyy') : '-'}</span>
                                <span className="text-xs text-gray-500">{item.createdAt ? format(new Date(item.createdAt), 'h:mm a') : '-'}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm">
                              <div className="flex space-x-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleEditItem(item)}
                                  className="h-8 w-8 p-0 border-blue-300 hover:border-blue-500 hover:bg-blue-50"
                                  title="Edit Item"
                                >
                                  <Edit className="h-3 w-3 text-blue-600" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleDeleteItem(item.id)}
                                  className="h-8 w-8 p-0 border-red-300 hover:border-red-500 hover:bg-red-50"
                                  title="Delete Item"
                                  disabled={deleteMutation.isPending}
                                >
                                  <Trash2 className="h-3 w-3 text-red-600" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            ) : (
              // Daily Summary View (existing)
              <Card>
                <CardHeader className="bg-gradient-to-r from-slate-50 to-gray-50 border-b">
                  <CardTitle className="text-xl text-gray-900 flex items-center">
                    <Calendar className="h-6 w-6 mr-2" />
                    Critical Items Summary - {format(new Date(selectedDate), 'MMMM dd, yyyy')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="min-w-full">
                      <thead className="bg-gradient-to-r from-blue-50 to-indigo-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider border-r">Lead Name</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider border-r">Critical Item</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider border-r">Project</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider border-r">What is Done</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider border-r">What is Pending</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider border-r">Start Date</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider border-r">Completion Date</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider border-r">Resource Requirement</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider border-r">Status</th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Priority</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {Object.entries(groupedItems).map(([leadName, items]) => 
                          (items as CriticalItem[]).map((item: CriticalItem, index: number) => (
                            <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                              <td className="px-4 py-3 text-sm font-medium text-gray-900 border-r">
                                {index === 0 ? leadName : ''}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 border-r">
                                {item.description}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 border-r">
                                {item.projectName}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 border-r">
                                {item.whatIsDone}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 border-r">
                                {item.whatIsPending}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 border-r">
                                {item.startDate ? format(new Date(item.startDate), 'MMM dd, yyyy') : '-'}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 border-r">
                                {item.completionDate ? format(new Date(item.completionDate), 'MMM dd, yyyy') : '-'}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 border-r">
                                {item.resourceRequirement}
                              </td>
                              <td className="px-4 py-3 text-sm border-r">
                                {getStatusBadge(item.status)}
                              </td>
                              <td className="px-4 py-3 text-sm">
                                {getCriticalityBadge(item.criticalityLevel)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
      
      {/* Edit Modal */}
      <ImprovedAddEditModal
        isOpen={isEditModalOpen}
        onClose={handleCloseEditModal}
        item={editingItem}
        selectedDate={selectedDate}
      />
    </div>
  );
}