import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Edit, Eye, Trash2, CheckCircle, Clock, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest } from "@/lib/queryClient";
import { CriticalItemWithProject } from "@shared/schema";
import { CRITICALITY_LEVELS, STATUS_OPTIONS } from "@/types";
import AddEditModal from "@/components/critical-items/add-edit-modal";
import { UserDisplay } from "@/components/ui/user-display";

interface ItemsTableProps {
  title: string;
  defaultFilters?: { 
    date?: string;
    highPriority?: boolean;
    myItems?: boolean;
    overdue?: boolean;
    [key: string]: any;
  };
}

export default function ItemsTable({ title, defaultFilters }: ItemsTableProps) {
  const [editingItem, setEditingItem] = useState<CriticalItemWithProject | null>(null);
  const [deletingItemId, setDeletingItemId] = useState<number | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const queryParams = new URLSearchParams();
  if (defaultFilters?.date) queryParams.append('date', defaultFilters.date);
  if (defaultFilters?.departmentId) queryParams.append('departmentId', defaultFilters.departmentId.toString());
  if (defaultFilters?.projectId) queryParams.append('projectId', defaultFilters.projectId.toString());
  if (defaultFilters?.criticalityLevel) queryParams.append('criticalityLevel', defaultFilters.criticalityLevel);
  if (defaultFilters?.status) queryParams.append('status', defaultFilters.status);
  if (defaultFilters?.leadName) queryParams.append('leadName', defaultFilters.leadName);
  if (defaultFilters?.search) queryParams.append('search', defaultFilters.search);
  
  const { data: allItems, error } = useQuery({
    queryKey: ['/api/critical-items', queryParams.toString()],
    queryFn: () => fetch(`/api/critical-items?${queryParams.toString()}`).then(res => res.json()),
    retry: false,
  });

  // Apply filters to items
  const items = allItems?.filter((item: CriticalItemWithProject) => {
    // Base filter: only critical priority items
    if (item.criticalityLevel !== 'critical') return false;
    
    // High Priority filter (show critical and high)
    if (defaultFilters?.highPriority && !['critical', 'high'].includes(item.criticalityLevel)) {
      return false;
    }
    
    // My Items filter (show items assigned to current user)
    if (defaultFilters?.myItems && user) {
      // Check if the item is assigned to current user (by leadName or firstName)
      const userName = user.firstName || user.email?.split('@')[0] || '';
      return item.leadName?.toLowerCase() === userName.toLowerCase();
    }
    
    // Overdue filter (show items past their completion date)
    if (defaultFilters?.overdue) {
      if (!item.completionDate) return false;
      const completionDate = new Date(item.completionDate);
      const today = new Date();
      return completionDate < today && item.status !== 'completed';
    }
    
    return true;
  }) || [];

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/critical-items/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/critical-items'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
      toast({
        title: "Success",
        description: "Critical item deleted successfully",
      });
      setDeletingItemId(null);
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Error",
        description: "Failed to delete critical item",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (error && isUnauthorizedError(error)) {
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
  }, [error, toast]);

  const getCriticalityConfig = (level: string) => {
    return CRITICALITY_LEVELS.find(c => c.value === level) || CRITICALITY_LEVELS[1];
  };

  const getStatusConfig = (status: string) => {
    return STATUS_OPTIONS.find(s => s.value === status) || STATUS_OPTIONS[0];
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "Not set";
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getLeadInitials = (name: string | null) => {
    if (!name) return "?";
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const handleDelete = (id: number) => {
    setDeletingItemId(id);
  };

  const confirmDelete = () => {
    if (deletingItemId) {
      deleteMutation.mutate(deletingItemId);
    }
  };

  return (
    <>
      <Card className="border-0 shadow-lg bg-white/60 backdrop-blur-sm overflow-hidden rounded-2xl">
        <CardHeader className="px-6 py-4 border-b border-slate-200/60 bg-white/50">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-bold bg-gradient-to-r from-slate-800 to-slate-600 bg-clip-text text-transparent">{title}</CardTitle>
            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-500 font-medium">
                Showing {items?.length || 0} critical priority items
              </span>
              <span className="text-xs text-red-600 bg-red-50 px-2 py-1 rounded-full font-medium">
                Critical Only
              </span>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Priority
                  </TableHead>
                  <TableHead className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Lead Name
                  </TableHead>
                  <TableHead className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Critical Item
                  </TableHead>
                  <TableHead className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Project
                  </TableHead>
                  <TableHead className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </TableHead>
                  <TableHead className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Due Date
                  </TableHead>
                  <TableHead className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date Created
                  </TableHead>
                  <TableHead className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Created By
                  </TableHead>
                  <TableHead className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Last Updated
                  </TableHead>
                  <TableHead className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="bg-white divide-y divide-gray-200">
                {items?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="px-6 py-8 text-center text-gray-500">
                      <div className="flex flex-col items-center space-y-2">
                        <span>No critical priority items found.</span>
                        <span className="text-xs text-gray-400">Only items marked as "Critical" priority are shown in this view.</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  items?.map((item: CriticalItemWithProject) => {
                    const criticalityConfig = getCriticalityConfig(item.criticalityLevel);
                    const statusConfig = getStatusConfig(item.status);
                    
                    return (
                      <TableRow key={item.id} className="hover:bg-gray-50">
                        <TableCell className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center space-x-2">
                            <div className={`w-3 h-3 rounded-full ${criticalityConfig.value === 'critical' ? 'bg-red-500' : criticalityConfig.value === 'high' ? 'bg-orange-500' : criticalityConfig.value === 'medium' ? 'bg-yellow-500' : 'bg-green-500'}`} />
                            <Badge 
                              className={`${criticalityConfig.bgColor} ${criticalityConfig.color} border px-3 py-1 text-xs font-medium rounded-full`}
                            >
                              {criticalityConfig.label}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback className="text-xs">
                                {getLeadInitials(item.leadName)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="ml-3">
                              <div className="text-sm font-medium text-gray-900">
                                {item.leadName || "Not assigned"}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4 max-w-xs">
                          <div className="text-sm text-gray-900 truncate">
                            {item.description}
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {item.project?.name || "No project"}
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center space-x-2">
                            {statusConfig.value === 'completed' && <CheckCircle className="w-4 h-4 text-green-500" />}
                            {statusConfig.value === 'in_progress' && <Clock className="w-4 h-4 text-blue-500" />}
                            {statusConfig.value === 'pending' && <Clock className="w-4 h-4 text-orange-500" />}
                            {statusConfig.value === 'blocked' && <XCircle className="w-4 h-4 text-red-500" />}
                            <Badge 
                              className={`${statusConfig.bgColor} ${statusConfig.color} border px-3 py-1 text-xs font-medium rounded-full`}
                            >
                              {statusConfig.label}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatDate(item.completionDate)}
                        </TableCell>
                        <TableCell className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          <div className="flex flex-col">
                            <span className="font-medium">{formatDate(item.createdAt ? item.createdAt.toString() : null)}</span>
                            <span className="text-xs text-gray-500">{item.createdAt ? new Date(item.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          <UserDisplay userId={item.createdBy} />
                        </TableCell>
                        <TableCell className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          <div className="flex flex-col">
                            <span className="font-medium">{formatDate(item.updatedAt ? item.updatedAt.toString() : null)}</span>
                            <span className="text-xs text-gray-500">{item.updatedAt ? new Date(item.updatedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                            {item.updatedBy && (
                              <div className="text-xs text-gray-500 mt-1">
                                <UserDisplay userId={item.updatedBy} showAvatar={false} className="text-xs" />
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          <div className="flex space-x-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingItem(item)}
                              className="text-blue-600 hover:text-blue-800"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-gray-600 hover:text-gray-800"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(item.id)}
                              className="text-red-600 hover:text-red-800"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Edit Modal */}
      <AddEditModal
        isOpen={!!editingItem}
        onClose={() => {
          setEditingItem(null);
        }}
        item={editingItem}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingItemId} onOpenChange={() => setDeletingItemId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the critical item.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
