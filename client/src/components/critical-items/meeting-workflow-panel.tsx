import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, User, Save, ArrowLeft, CheckCircle, Clock, AlertTriangle, Edit2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { isUnauthorizedError } from '@/lib/authUtils';
import { z } from 'zod';

const formSchema = z.object({
  leadName: z.string().min(1, "Lead name is required"),
  description: z.string().min(1, "Description is required"),
  projectId: z.number().nullable().optional(),
  whatIsDone: z.string().optional(),
  whatIsPending: z.string().optional(),
  startDate: z.string().optional().transform(val => val === "" ? undefined : val),
  completionDate: z.string().optional().transform(val => val === "" ? undefined : val),
  resourceRequirement: z.string().optional(),
  criticalityLevel: z.enum(["low", "medium", "high", "critical"]),
  meetingDate: z.string(),
  status: z.enum(["pending", "in_progress", "completed", "blocked"]),
});

interface MeetingWorkflowPanelProps {
  selectedDate: string;
  selectedLead: string | null;
  onLeadChange: (lead: string | null) => void;
}

export function MeetingWorkflowPanel({ selectedDate, selectedLead, onLeadChange }: MeetingWorkflowPanelProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [formData, setFormData] = useState({
    description: '',
    projectId: null as number | null,
    whatIsDone: '',
    whatIsPending: '',
    startDate: '',
    completionDate: '',
    resourceRequirement: '',
    criticalityLevel: 'medium' as const,
    status: 'pending' as const,
  });

  const { data: projects } = useQuery({
    queryKey: ['/api/projects'],
  });

  const { data: leadNames } = useQuery({
    queryKey: ['/api/lead-names'],
  });

  const { data: leadItems } = useQuery({
    queryKey: ['/api/critical-items/lead', selectedLead, 'date', selectedDate],
    enabled: !!selectedLead,
  });

  const createMutation = useMutation({
    mutationFn: async (data: z.infer<typeof formSchema>) => {
      if (editingItem) {
        return apiRequest('PUT', `/api/critical-items/${editingItem.id}`, data);
      }
      return apiRequest('POST', '/api/critical-items', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/critical-items'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/critical-items/lead', selectedLead, 'date', selectedDate] });
      toast({
        title: "Success",
        description: editingItem ? "Critical item updated successfully" : "Critical item added successfully",
      });
      // Reset form and return to lead selection
      resetForm();
      setIsAddingItem(false);
      setEditingItem(null);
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
        description: "Failed to add critical item",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      description: '',
      projectId: null,
      whatIsDone: '',
      whatIsPending: '',
      startDate: '',
      completionDate: '',
      resourceRequirement: '',
      criticalityLevel: 'medium',
      status: 'pending',
    });
  };

  const startEditing = (item: any) => {
    setEditingItem(item);
    setFormData({
      description: item.description || '',
      projectId: item.projectId || null,
      whatIsDone: item.whatIsDone || '',
      whatIsPending: item.whatIsPending || '',
      startDate: item.startDate || '',
      completionDate: item.completionDate || '',
      resourceRequirement: item.resourceRequirement || '',
      criticalityLevel: item.criticalityLevel || 'medium',
      status: item.status || 'pending',
    });
    setIsAddingItem(true);
  };

  const cancelEdit = () => {
    setEditingItem(null);
    setIsAddingItem(false);
    resetForm();
  };

  // Check if editing is allowed (only for current date)
  const canEdit = (item: any) => {
    const today = new Date().toISOString().split('T')[0];
    return item.meetingDate === today || item.meetingDate === selectedDate;
  };

  const handleSave = () => {
    if (!selectedLead || !formData.description.trim()) {
      toast({
        title: "Error",
        description: "Please select a lead and enter a description",
        variant: "destructive",
      });
      return;
    }

    const submitData = {
      leadName: selectedLead,
      description: formData.description,
      projectId: formData.projectId,
      whatIsDone: formData.whatIsDone || undefined,
      whatIsPending: formData.whatIsPending || undefined,
      startDate: formData.startDate || undefined,
      completionDate: formData.completionDate || undefined,
      resourceRequirement: formData.resourceRequirement || undefined,
      criticalityLevel: formData.criticalityLevel,
      meetingDate: selectedDate,
      status: formData.status,
    };

    createMutation.mutate(submitData);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'in_progress': return <Clock className="h-4 w-4 text-blue-600" />;
      case 'blocked': return <AlertTriangle className="h-4 w-4 text-red-600" />;
      default: return <Clock className="h-4 w-4 text-orange-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800 border-green-200';
      case 'in_progress': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'blocked': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-orange-100 text-orange-800 border-orange-200';
    }
  };

  const getCriticalityColor = (level: string) => {
    switch (level) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-200';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'medium': return 'bg-blue-100 text-blue-800 border-blue-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  if (!selectedLead && !isAddingItem) {
    return (
      <div className="h-full flex flex-col">
        <div className="p-6 border-b border-slate-200 bg-gradient-to-r from-purple-50 to-indigo-50">
          <h2 className="text-xl font-bold text-slate-800 mb-2">Add Critical Items</h2>
          <p className="text-sm text-slate-600">Select a lead from the list to add critical items</p>
        </div>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center text-slate-500 w-full max-w-sm">
            <User className="mx-auto h-16 w-16 text-slate-300 mb-4" />
            <p className="text-lg font-medium mb-2">Select a Lead</p>
            <p className="text-sm mb-6">Choose which lead you want to add critical items for</p>
            
            {/* Lead Selection Dropdown */}
            {leadNames && leadNames.length > 0 ? (
              <Select onValueChange={onLeadChange}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select a lead..." />
                </SelectTrigger>
                <SelectContent>
                  {leadNames.map((leadName: string) => (
                    <SelectItem key={leadName} value={leadName}>
                      <div className="flex items-center space-x-2">
                        <User className="h-4 w-4" />
                        <span>{leadName}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="text-sm text-slate-500">No leads available. Please add lead names in Masters section.</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (selectedLead && !isAddingItem) {
    return (
      <div className="h-full flex flex-col">
        <div className="p-6 border-b border-slate-200 bg-gradient-to-r from-purple-50 to-indigo-50">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-800 mb-1">{selectedLead}'s Items</h2>
              <p className="text-sm text-slate-600">{new Date(selectedDate).toLocaleDateString()}</p>
            </div>
            <Button
              onClick={() => setIsAddingItem(true)}
              className="bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Item
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {leadItems && Array.isArray(leadItems) && leadItems.length > 0 ? (
            <div className="space-y-3">
              {(leadItems as any[]).map((item: any) => (
                <Card key={item.id} className="border border-slate-200">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        {getStatusIcon(item.status)}
                        <Badge variant="outline" className={getStatusColor(item.status)}>
                          {item.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline" className={getCriticalityColor(item.criticalityLevel)}>
                          {item.criticalityLevel}
                        </Badge>
                        {canEdit(item) && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => startEditing(item)}
                            className="h-6 w-6 p-0"
                          >
                            <Edit2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                    
                    <p className="font-medium text-slate-800 mb-2">{item.description}</p>
                    
                    {item.whatIsDone && (
                      <div className="mb-2">
                        <p className="text-xs text-green-700 font-medium">Done:</p>
                        <p className="text-sm text-slate-600">{item.whatIsDone}</p>
                      </div>
                    )}
                    
                    {item.whatIsPending && (
                      <div className="mb-2">
                        <p className="text-xs text-orange-700 font-medium">Pending:</p>
                        <p className="text-sm text-slate-600">{item.whatIsPending}</p>
                      </div>
                    )}
                    
                    {item.resourceRequirement && (
                      <div className="mb-2">
                        <p className="text-xs text-blue-700 font-medium">Resources:</p>
                        <p className="text-sm text-slate-600">{item.resourceRequirement}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-500">
              <CheckCircle className="mx-auto h-12 w-12 text-slate-300 mb-3" />
              <p className="text-lg font-medium mb-2">No Items Yet</p>
              <p className="text-sm">Click "Add Item" to create the first critical item for {selectedLead}</p>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-2">
          <Button
            onClick={() => onLeadChange(null)}
            variant="outline"
            className="w-full"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Lead Selection
          </Button>
        </div>
      </div>
    );
  }

  // Add Item Form
  return (
    <div className="h-full flex flex-col">
      <div className="p-6 border-b border-slate-200 bg-gradient-to-r from-purple-50 to-indigo-50">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-800 mb-1">
              {editingItem ? 'Edit Item' : 'Add Item'} for {selectedLead}
            </h2>
            <p className="text-sm text-slate-600">{new Date(selectedDate).toLocaleDateString()}</p>
          </div>
          <Button
            onClick={() => editingItem ? cancelEdit() : setIsAddingItem(false)}
            variant="outline"
            size="sm"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Description */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">Description *</label>
          <Textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Enter critical item description..."
            className="min-h-[80px]"
          />
        </div>

        {/* Project Selection */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">Project (Optional)</label>
          <Select
            value={formData.projectId?.toString() || "0"}
            onValueChange={(value) => setFormData({ ...formData, projectId: value === "0" ? null : Number(value) })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">No Project</SelectItem>
              {Array.isArray(projects) ? projects.map((project: any) => (
                <SelectItem key={project.id} value={project.id.toString()}>
                  {project.name}
                </SelectItem>
              )) : null}
            </SelectContent>
          </Select>
        </div>

        {/* Status */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">Status</label>
          <Select
            value={formData.status}
            onValueChange={(value: any) => setFormData({ ...formData, status: value })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="blocked">Blocked</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Criticality Level */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">Priority Level</label>
          <Select
            value={formData.criticalityLevel}
            onValueChange={(value: any) => setFormData({ ...formData, criticalityLevel: value })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="low">Low</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* What is Done */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">What is Done</label>
          <Textarea
            value={formData.whatIsDone}
            onChange={(e) => setFormData({ ...formData, whatIsDone: e.target.value })}
            placeholder="What has been completed..."
            className="min-h-[60px]"
          />
        </div>

        {/* What is Pending */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">What is Pending</label>
          <Textarea
            value={formData.whatIsPending}
            onChange={(e) => setFormData({ ...formData, whatIsPending: e.target.value })}
            placeholder="What needs to be done..."
            className="min-h-[60px]"
          />
        </div>

        {/* Start Date */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">Start Date</label>
          <Input
            type="date"
            value={formData.startDate}
            onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
          />
        </div>

        {/* Completion Date */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">Target Completion Date</label>
          <Input
            type="date"
            value={formData.completionDate}
            onChange={(e) => setFormData({ ...formData, completionDate: e.target.value })}
          />
        </div>

        {/* Resources Needed */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700">Resources Needed</label>
          <Input
            value={formData.resourceRequirement}
            onChange={(e) => setFormData({ ...formData, resourceRequirement: e.target.value })}
            placeholder="Resources required..."
          />
        </div>
      </div>

      {/* Save Button */}
      <div className="p-4 border-t border-slate-200 bg-slate-50">
        <Button
          onClick={handleSave}
          disabled={createMutation.isPending || !formData.description.trim()}
          className="w-full bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700"
        >
          <Save className="mr-2 h-4 w-4" />
          {createMutation.isPending 
            ? (editingItem ? 'Updating...' : 'Saving...') 
            : (editingItem ? 'Update Item' : 'Save Critical Item')
          }
        </Button>
      </div>
    </div>
  );
}