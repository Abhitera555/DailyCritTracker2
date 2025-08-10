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
import { FileDown, Mail, Calendar, Users, CheckCircle, Clock, AlertTriangle, ArrowLeft, CalendarIcon } from "lucide-react";
import { Link, useLocation } from "wouter";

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
  status: 'pending' | 'in_progress' | 'completed';
  criticality: 'low' | 'medium' | 'high';
  createdAt: string;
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
  };

  // Fetch today's critical items (only items created on this date)
  const { data: criticalItems = [], isLoading } = useQuery({
    queryKey: ['/api/meeting-summary', selectedDate],
    queryFn: async () => {
      const response = await fetch(`/api/meeting-summary/${selectedDate}`);
      if (!response.ok) throw new Error('Failed to fetch meeting summary');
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
      await apiRequest('/api/send-meeting-summary', 'POST', {
        date: selectedDate,
        recipientIds: selectedRecipients,
      });
    },
    onSuccess: () => {
      setIsEmailDialogOpen(false);
      setSelectedRecipients([]);
      toast({
        title: "Success",
        description: "Meeting summary sent successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send meeting summary",
        variant: "destructive",
      });
    },
  });

  const handleRecipientToggle = (recipientId: number, checked: boolean) => {
    if (checked) {
      setSelectedRecipients([...selectedRecipients, recipientId]);
    } else {
      setSelectedRecipients(selectedRecipients.filter(id => id !== recipientId));
    }
  };

  const handleSendEmail = () => {
    if (selectedRecipients.length === 0) {
      toast({
        title: "Validation Error",
        description: "Please select at least one recipient",
        variant: "destructive",
      });
      return;
    }
    sendEmailMutation.mutate();
  };

  // Group items by lead name
  const groupedItems = criticalItems?.reduce((acc: Record<string, any[]>, item: any) => {
    if (!acc[item.leadName]) {
      acc[item.leadName] = [];
    }
    acc[item.leadName].push(item);
    return acc;
  }, {}) || {};

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100"><CheckCircle className="h-3 w-3 mr-1" />Completed</Badge>;
      case 'in_progress':
        return <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100"><Clock className="h-3 w-3 mr-1" />In Progress</Badge>;
      default:
        return <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
    }
  };

  const getCriticalityBadge = (criticality: string) => {
    switch (criticality) {
      case 'high':
        return <Badge variant="destructive"><AlertTriangle className="h-3 w-3 mr-1" />High</Badge>;
      case 'medium':
        return <Badge className="bg-orange-100 text-orange-800 hover:bg-orange-100"><AlertTriangle className="h-3 w-3 mr-1" />Medium</Badge>;
      default:
        return <Badge variant="secondary"><AlertTriangle className="h-3 w-3 mr-1" />Low</Badge>;
    }
  };

  const totalItems = criticalItems?.length || 0;
  const completedItems = criticalItems?.filter((item: any) => item.status === 'completed').length || 0;
  const pendingItems = criticalItems?.filter((item: any) => item.status !== 'completed').length || 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
      <div className="container mx-auto px-4 py-6">
        <div className="mb-6">
          {/* Back Button */}
          <div className="mb-4">
            <Link href="/">
              <Button 
                variant="outline" 
                size="lg"
                className="bg-white hover:bg-gray-50 border-2 border-blue-300 text-blue-700 font-semibold px-6 py-3 rounded-full shadow-lg hover:shadow-xl transition-all duration-200"
              >
                <ArrowLeft className="mr-3 h-5 w-5" />
                Back to Dashboard
              </Button>
            </Link>
          </div>
          
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-6">
              <div>
                <h1 className="text-3xl font-bold text-slate-800 flex items-center">
                  <Calendar className="mr-3 h-8 w-8 text-blue-600" />
                  Meeting Summary
                </h1>
                <p className="text-slate-600 mt-2">
                  Daily critical items summary for {format(new Date(selectedDate), 'MMMM dd, yyyy')}
                </p>
              </div>
              
              {/* Date Picker */}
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
            </div>
            <div className="flex space-x-3">
              <Button
                onClick={() => exportMutation.mutate()}
                disabled={exportMutation.isPending || totalItems === 0}
                className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
              >
                <FileDown className="h-4 w-4 mr-2" />
                {exportMutation.isPending ? "Exporting..." : "Export to Excel"}
              </Button>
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
                    <p className="text-sm font-medium text-gray-600">Leads</p>
                    <p className="text-2xl font-bold text-purple-600">{Object.keys(groupedItems).length}</p>
                  </div>
                  <Users className="h-8 w-8 text-purple-500" />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Excel-like Grid */}
        <Card className="border-0 shadow-lg bg-white/60 backdrop-blur-sm rounded-2xl">
          <CardHeader className="border-b border-slate-200/60">
            <CardTitle className="text-xl font-bold text-slate-800">Meeting Details - Excel Grid View</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="text-center py-12 text-gray-500">Loading meeting summary...</div>
            ) : totalItems === 0 ? (
              <div className="text-center py-12">
                <Calendar className="h-16 w-16 mx-auto text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Items for Today</h3>
                <p className="text-gray-600">No critical items found for the selected date.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider border-r">Lead Name</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider border-r">Critical Items</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider border-r">Project Name</th>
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
                            {format(new Date(item.startDate), 'MMM dd, yyyy')}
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
                            {getCriticalityBadge(item.criticality)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}