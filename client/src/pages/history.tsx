import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header-fixed";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CalendarIcon, Search, Download, BarChart3, AlertTriangle, CheckCircle, Clock } from "lucide-react";
import { format } from "date-fns";

export default function History() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>(new Date());
  const [appliedFilters, setAppliedFilters] = useState<{startDate?: string, endDate?: string}>({});
  const [isFiltering, setIsFiltering] = useState(false);

  // Handle unauthorized access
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

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Apply filters function
  const handleApplyFilters = () => {
    setIsFiltering(true);
    const filters: {startDate?: string, endDate?: string} = {};
    
    if (startDate) {
      filters.startDate = format(startDate, 'yyyy-MM-dd');
    }
    if (endDate) {
      filters.endDate = format(endDate, 'yyyy-MM-dd');
    }
    
    setAppliedFilters(filters);
    setTimeout(() => setIsFiltering(false), 500);
  };

  // Fetch historical data based on applied filters
  const { data: historicalData, isLoading: dataLoading } = useQuery({
    queryKey: ['/api/historical-data', appliedFilters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (appliedFilters.startDate) params.append('startDate', appliedFilters.startDate);
      if (appliedFilters.endDate) params.append('endDate', appliedFilters.endDate);
      
      const response = await fetch(`/api/historical-data?${params.toString()}`, {
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch historical data');
      }
      
      return response.json();
    },
    enabled: Object.keys(appliedFilters).length > 0,
  });

  // Parse historical data
  const criticalItems = historicalData?.criticalItems || [];
  const emailLogs = historicalData?.emailLogs || [];
  const userActivities = historicalData?.userActivities || [];
  
  const totalActivities = criticalItems.length + emailLogs.length + userActivities.length;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex h-screen bg-gray-50">
        {/* Sidebar */}
        <Sidebar />
        
        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Header */}
          <Header />
          
          {/* Content */}
          <main className="flex-1 overflow-y-auto p-6">
            {/* Filter Controls */}
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Historical Data Filter
                </CardTitle>
                <CardDescription>
                  Filter historical data by date range to view comprehensive activity records
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                  {/* Start Date */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Start Date</label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full justify-start text-left font-normal"
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {startDate ? format(startDate, "PPP") : <span>Select start date</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={startDate}
                          onSelect={setStartDate}
                          disabled={(date) => date > new Date()}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* End Date */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">End Date</label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full justify-start text-left font-normal"
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {endDate ? format(endDate, "PPP") : <span>Select end date</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={endDate}
                          onSelect={setEndDate}
                          disabled={(date) => {
                            if (date > new Date()) return true;
                            if (startDate && date < startDate) return true;
                            return false;
                          }}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* Submit Button */}
                  <Button 
                    onClick={handleApplyFilters}
                    disabled={isFiltering || (!startDate && !endDate)}
                    className="w-full"
                  >
                    <Search className="mr-2 h-4 w-4" />
                    {isFiltering ? 'Filtering...' : 'Apply Filter'}
                  </Button>
                </div>

                {/* Active Filters Display */}
                {Object.keys(appliedFilters).length > 0 && (
                  <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                    <div className="flex items-center gap-2 text-sm text-blue-800">
                      <AlertTriangle className="h-4 w-4" />
                      <span className="font-medium">Active Filters:</span>
                      {appliedFilters.startDate && (
                        <Badge variant="secondary">
                          From: {format(new Date(appliedFilters.startDate), "MMM dd, yyyy")}
                        </Badge>
                      )}
                      {appliedFilters.endDate && (
                        <Badge variant="secondary">
                          To: {format(new Date(appliedFilters.endDate), "MMM dd, yyyy")}
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Summary Stats */}
            {Object.keys(appliedFilters).length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600">Total Activities</p>
                        <p className="text-2xl font-bold">{totalActivities}</p>
                      </div>
                      <BarChart3 className="h-8 w-8 text-blue-500" />
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600">Critical Items</p>
                        <p className="text-2xl font-bold">{criticalItems.length}</p>
                      </div>
                      <AlertTriangle className="h-8 w-8 text-red-500" />
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600">Email Notifications</p>
                        <p className="text-2xl font-bold">{emailLogs.length}</p>
                      </div>
                      <Download className="h-8 w-8 text-green-500" />
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600">User Activities</p>
                        <p className="text-2xl font-bold">{userActivities.length}</p>
                      </div>
                      <CheckCircle className="h-8 w-8 text-purple-500" />
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Historical Data Tables */}
            {Object.keys(appliedFilters).length > 0 && (
              <div className="space-y-6">
                {/* Critical Items */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-red-500" />
                      Critical Items ({criticalItems.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {dataLoading ? (
                      <div className="flex items-center justify-center p-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                      </div>
                    ) : criticalItems.length > 0 ? (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Lead Name</TableHead>
                            <TableHead>Project</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Criticality</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {criticalItems.map((item: any, index: number) => (
                            <TableRow key={index}>
                              <TableCell>{format(new Date(item.meetingDate || item.createdAt), "MMM dd, yyyy")}</TableCell>
                              <TableCell>{item.leadName}</TableCell>
                              <TableCell>{item.project?.name || 'N/A'}</TableCell>
                              <TableCell className="max-w-xs truncate">{item.description}</TableCell>
                              <TableCell>
                                <Badge variant={item.status === 'completed' ? 'default' : item.status === 'in_progress' ? 'secondary' : 'destructive'}>
                                  {item.status}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Badge variant={item.criticalityLevel === 'high' ? 'destructive' : item.criticalityLevel === 'medium' ? 'secondary' : 'outline'}>
                                  {item.criticalityLevel}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    ) : (
                      <div className="text-center text-gray-500 py-8">
                        No critical items found for the selected date range
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Email Notifications */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Download className="h-5 w-5 text-green-500" />
                      Email Notifications ({emailLogs.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {emailLogs.length > 0 ? (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Recipients</TableHead>
                            <TableHead>Subject</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {emailLogs.map((log: any, index: number) => (
                            <TableRow key={index}>
                              <TableCell>{format(new Date(log.sentAt), "MMM dd, yyyy HH:mm")}</TableCell>
                              <TableCell>{Array.isArray(log.recipients) ? log.recipients.join(', ') : log.recipients}</TableCell>
                              <TableCell className="max-w-xs truncate">{log.subject}</TableCell>
                              <TableCell>
                                <Badge variant={log.status === 'sent' ? 'default' : 'destructive'}>
                                  {log.status}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    ) : (
                      <div className="text-center text-gray-500 py-8">
                        No email notifications found for the selected date range
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* User Activities */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-purple-500" />
                      User Activities ({userActivities.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {userActivities.length > 0 ? (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>User</TableHead>
                            <TableHead>Action</TableHead>
                            <TableHead>Details</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {userActivities.map((activity: any, index: number) => (
                            <TableRow key={index}>
                              <TableCell>{format(new Date(activity.createdAt), "MMM dd, yyyy HH:mm")}</TableCell>
                              <TableCell>{activity.userName}</TableCell>
                              <TableCell>
                                <Badge variant="outline">{activity.action}</Badge>
                              </TableCell>
                              <TableCell className="max-w-xs truncate">{activity.details}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    ) : (
                      <div className="text-center text-gray-500 py-8">
                        No user activities found for the selected date range
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Initial State Message */}
            {Object.keys(appliedFilters).length === 0 && (
              <Card>
                <CardContent className="text-center py-12">
                  <BarChart3 className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-800 mb-2">View Historical Data</h3>
                  <p className="text-gray-600 mb-4">
                    Select a date range above and click "Apply Filter" to view comprehensive historical data including critical items, email notifications, and user activities.
                  </p>
                </CardContent>
              </Card>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
