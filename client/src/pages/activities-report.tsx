import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Calendar, User, Building, AlertTriangle, CheckCircle, Clock, Target, Download, Filter, Search, Activity, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/hooks/useAuth";

export default function ActivitiesReport() {
  const { isAuthenticated } = useAuth();
  const [dateRange, setDateRange] = useState({
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days ago
    to: new Date().toISOString().split('T')[0]
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterLead, setFilterLead] = useState("all");

  if (!isAuthenticated) {
    return null;
  }

  const { data: allItems = [], isLoading: itemsLoading } = useQuery<any[]>({
    queryKey: ['/api/critical-items', 'all-activities'],
    queryFn: async () => {
      const response = await fetch('/api/critical-items/all', {
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return await response.json();
    },
  });

  const { data: leadNames = [] } = useQuery<string[]>({
    queryKey: ['/api/lead-names'],
  });

  const { data: projects = [] } = useQuery({
    queryKey: ['/api/projects'],
  });

  // Filter and search activities
  const filteredActivities = allItems.filter((item: any) => {
    const matchesSearch = searchTerm === "" || 
      item.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.leadName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.projectName?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = filterStatus === "all" || item.status === filterStatus;
    const matchesLead = filterLead === "all" || item.leadName === filterLead;

    const itemDate = new Date(item.createdAt).toISOString().split('T')[0];
    const matchesDateRange = itemDate >= dateRange.from && itemDate <= dateRange.to;

    return matchesSearch && matchesStatus && matchesLead && matchesDateRange;
  });

  // Calculate summary statistics
  const summaryStats = {
    totalItems: filteredActivities.length,
    completed: filteredActivities.filter(item => item.status === 'completed').length,
    pending: filteredActivities.filter(item => item.status === 'pending').length,
    inProgress: filteredActivities.filter(item => item.status === 'in-progress').length,
    highPriority: filteredActivities.filter(item => ['high', 'critical'].includes(item.criticalityLevel)).length
  };

  // Group activities by lead
  const activitiesByLead = filteredActivities.reduce((acc: any, item: any) => {
    const lead = item.leadName || 'Unassigned';
    if (!acc[lead]) {
      acc[lead] = [];
    }
    acc[lead].push(item);
    return acc;
  }, {});

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'in-progress':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'pending':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getCriticalityColor = (criticality: string) => {
    switch (criticality) {
      case 'high':
      case 'critical':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const exportToCSV = () => {
    const headers = [
      'Date Created',
      'Lead Name',
      'Project',
      'Description',
      'Status',
      'Priority',
      'Target Date',
      'Completion Date',
      'Resources Required',
      'Remarks'
    ];

    const csvData = filteredActivities.map(item => [
      new Date(item.createdAt).toLocaleDateString(),
      item.leadName || '',
      item.projectName || '',
      item.description || '',
      item.status || '',
      item.criticalityLevel || '',
      item.targetDate ? new Date(item.targetDate).toLocaleDateString() : '',
      item.completionDate ? new Date(item.completionDate).toLocaleDateString() : '',
      item.resourcesRequired || '',
      item.remarks || ''
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(field => `"${field}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `activities-report-${dateRange.from}-to-${dateRange.to}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (itemsLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border-b border-purple-200 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button 
                variant="ghost" 
                onClick={() => window.history.back()}
                className="text-purple-600 hover:text-purple-800"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 flex items-center">
                  <Activity className="h-6 w-6 mr-2 text-purple-600" />
                  All Activities Report
                </h1>
                <p className="text-gray-600 mt-1">
                  Comprehensive view of all critical items and activities
                </p>
              </div>
            </div>
            <Button onClick={exportToCSV} className="bg-purple-600 hover:bg-purple-700">
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        {/* Summary Statistics */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-blue-600">{summaryStats.totalItems}</div>
              <div className="text-sm text-gray-500">Total Items</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-green-600">{summaryStats.completed}</div>
              <div className="text-sm text-gray-500">Completed</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-yellow-600">{summaryStats.inProgress}</div>
              <div className="text-sm text-gray-500">In Progress</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-red-600">{summaryStats.pending}</div>
              <div className="text-sm text-gray-500">Pending</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-orange-600">{summaryStats.highPriority}</div>
              <div className="text-sm text-gray-500">High Priority</div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Filter className="h-5 w-5 mr-2" />
              Filters & Search
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">From Date</label>
                <div className="relative">
                  <Input
                    type="date"
                    value={dateRange.from}
                    onChange={(e) => setDateRange({...dateRange, from: e.target.value})}
                  />
                  {dateRange.from && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute right-1 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0 hover:bg-gray-100"
                      onClick={() => setDateRange({...dateRange, from: ''})}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">To Date</label>
                <div className="relative">
                  <Input
                    type="date"
                    value={dateRange.to}
                    onChange={(e) => setDateRange({...dateRange, to: e.target.value})}
                  />
                  {dateRange.to && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute right-1 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0 hover:bg-gray-100"
                      onClick={() => setDateRange({...dateRange, to: ''})}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Status</label>
                <div className="relative">
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger>
                      <SelectValue placeholder="All Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="in-progress">In Progress</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                  {filterStatus && filterStatus !== 'all' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute right-8 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0 hover:bg-gray-100"
                      onClick={() => setFilterStatus('all')}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Lead</label>
                <div className="relative">
                  <Select value={filterLead} onValueChange={setFilterLead}>
                    <SelectTrigger>
                      <SelectValue placeholder="All Leads" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Leads</SelectItem>
                      {leadNames.map((lead: string) => (
                        <SelectItem key={lead} value={lead}>{lead}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {filterLead && filterLead !== 'all' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute right-8 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0 hover:bg-gray-100"
                      onClick={() => setFilterLead('all')}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Search</label>
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-3 top-3 text-gray-400" />
                  <Input
                    placeholder="Search description, lead, project..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 pr-8"
                  />
                  {searchTerm && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute right-1 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0 hover:bg-gray-100"
                      onClick={() => setSearchTerm('')}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Activities Table */}
        <Card>
          <CardHeader>
            <CardTitle>All Activities ({filteredActivities.length} items)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Lead</TableHead>
                    <TableHead>Project</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Target Date</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredActivities.map((item: any) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-sm">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center">
                          <User className="h-4 w-4 mr-2 text-gray-400" />
                          {item.leadName || 'Unassigned'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center">
                          <Building className="h-4 w-4 mr-2 text-gray-400" />
                          {item.projectName || '-'}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="truncate" title={item.description}>
                          {item.description}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(item.status)}>
                          {item.status === 'completed' && <CheckCircle className="h-3 w-3 mr-1" />}
                          {item.status === 'in-progress' && <Clock className="h-3 w-3 mr-1" />}
                          {item.status === 'pending' && <AlertTriangle className="h-3 w-3 mr-1" />}
                          {item.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={getCriticalityColor(item.criticalityLevel)}>
                          {item.criticalityLevel || 'medium'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">
                        {item.targetDate ? new Date(item.targetDate).toLocaleDateString() : '-'}
                      </TableCell>
                      <TableCell>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => window.open(`/items/total/${new Date(item.createdAt).toISOString().split('T')[0]}`, '_blank')}
                        >
                          View Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {filteredActivities.length === 0 && (
              <div className="text-center py-12">
                <Activity className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No activities found</h3>
                <p className="text-gray-500">
                  Try adjusting your filters or search terms to see more results.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Activities by Lead Summary */}
        {Object.keys(activitiesByLead).length > 0 && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Activities Summary by Lead</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.entries(activitiesByLead).map(([lead, items]: [string, any]) => (
                  <Card key={lead} className="border">
                    <CardContent className="p-4">
                      <h3 className="font-medium text-gray-900 mb-2">{lead}</h3>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span>Total Items:</span>
                          <span className="font-medium">{items.length}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Completed:</span>
                          <span className="font-medium text-green-600">
                            {items.filter((i: any) => i.status === 'completed').length}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Pending:</span>
                          <span className="font-medium text-red-600">
                            {items.filter((i: any) => i.status === 'pending').length}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}