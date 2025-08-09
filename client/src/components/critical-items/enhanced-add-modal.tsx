import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, User, Calendar, Briefcase, Clock, CheckCircle, AlertCircle } from "lucide-react";

interface Project {
  id: number;
  name: string;
  departmentId: number;
  department?: {
    id: number;
    name: string;
  };
}

interface CriticalItem {
  id: number;
  leadName: string;
  description: string;
  projectId?: number;
  whatIsDone?: string;
  whatToDo?: string;
  resourcesNeeded?: string;
  status: string;
  criticalityLevel: string;
  meetingDate: string;
  project?: {
    id: number;
    name: string;
    department?: {
      name: string;
    };
  };
}

const formSchema = z.object({
  leadName: z.string().min(1, "Lead name is required"),
  description: z.string().min(1, "Description is required"),
  projectId: z.number().optional(),
  whatIsDone: z.string().optional(),
  whatToDo: z.string().optional(),
  resourcesNeeded: z.string().optional(),
  status: z.enum(["pending", "in_progress", "completed", "blocked"]),
  criticalityLevel: z.enum(["low", "medium", "high", "critical"]),
  meetingDate: z.string(),
});

interface EnhancedAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: string;
  editingItem?: CriticalItem;
}

export default function EnhancedAddModal({
  isOpen,
  onClose,
  selectedDate,
  editingItem,
}: EnhancedAddModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedLead, setSelectedLead] = useState<string>("");

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      leadName: "",
      description: "",
      projectId: undefined,
      whatIsDone: "",
      whatToDo: "",
      resourcesNeeded: "",
      status: "pending",
      criticalityLevel: "medium",
      meetingDate: selectedDate,
    },
  });

  // Fetch data
  const { data: leadNames } = useQuery<string[]>({
    queryKey: ['/api/lead-names'],
    retry: false,
  });

  const { data: projects } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    retry: false,
  });

  // Fetch existing items for selected lead and date
  const { data: leadItems } = useQuery<CriticalItem[]>({
    queryKey: ['/api/critical-items/lead', selectedLead, 'date', selectedDate],
    enabled: !!selectedLead && selectedLead !== "",
    retry: false,
  });

  // Update form when editing
  useEffect(() => {
    if (editingItem) {
      form.reset({
        leadName: editingItem.leadName,
        description: editingItem.description,
        projectId: editingItem.projectId,
        whatIsDone: editingItem.whatIsDone || "",
        whatToDo: editingItem.whatToDo || "",
        resourcesNeeded: editingItem.resourcesNeeded || "",
        status: editingItem.status as any,
        criticalityLevel: editingItem.criticalityLevel as any,
        meetingDate: editingItem.meetingDate,
      });
      setSelectedLead(editingItem.leadName);
    } else {
      form.reset({
        leadName: "",
        description: "",
        projectId: undefined,
        whatIsDone: "",
        whatToDo: "",
        resourcesNeeded: "",
        status: "pending",
        criticalityLevel: "medium",
        meetingDate: selectedDate,
      });
      setSelectedLead("");
    }
  }, [editingItem, selectedDate, form]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (data: z.infer<typeof formSchema>) => {
      return await apiRequest('/api/critical-items', { method: 'POST', body: data });
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Critical item created successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/critical-items'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/critical-items/lead'] });
      form.reset();
      setSelectedLead("");
      onClose();
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => window.location.href = "/api/login", 500);
        return;
      }
      toast({
        title: "Error",
        description: error.message || "Failed to create critical item",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: z.infer<typeof formSchema>) => {
      return await apiRequest(`/api/critical-items/${editingItem?.id}`, {
        method: 'PUT',
        body: data,
      });
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Critical item updated successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/critical-items'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/critical-items/lead'] });
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update critical item",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    if (editingItem) {
      updateMutation.mutate(values);
    } else {
      createMutation.mutate(values);
    }
  };

  const handleLeadSelect = (leadName: string) => {
    form.setValue("leadName", leadName);
    setSelectedLead(leadName);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "bg-green-100 text-green-800";
      case "in_progress": return "bg-blue-100 text-blue-800";
      case "blocked": return "bg-red-100 text-red-800";
      default: return "bg-yellow-100 text-yellow-800";
    }
  };

  const getCriticalityColor = (level: string) => {
    switch (level) {
      case "critical": return "bg-red-100 text-red-800";
      case "high": return "bg-orange-100 text-orange-800";
      case "medium": return "bg-blue-100 text-blue-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center text-xl">
            <Plus className="mr-2 h-5 w-5 text-purple-600" />
            {editingItem ? "Edit Critical Item" : "Add Critical Item"}
          </DialogTitle>
          <DialogDescription>
            {editingItem ? "Update the critical item details" : "Create a new critical item for your daily meeting"}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 overflow-hidden">
          {/* Form Section */}
          <div className="space-y-4">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                {/* Lead Name Selection */}
                <FormField
                  control={form.control}
                  name="leadName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center">
                        <User className="mr-2 h-4 w-4" />
                        Lead Name
                      </FormLabel>
                      <Select onValueChange={handleLeadSelect} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="bg-white">
                            <SelectValue placeholder="Select lead name" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {leadNames?.map((name) => (
                            <SelectItem key={name} value={name}>
                              {name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Project Selection */}
                <FormField
                  control={form.control}
                  name="projectId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center">
                        <Briefcase className="mr-2 h-4 w-4" />
                        Project (Optional)
                      </FormLabel>
                      <Select
                        onValueChange={(value) => field.onChange(value ? Number(value) : undefined)}
                        value={field.value?.toString()}
                      >
                        <FormControl>
                          <SelectTrigger className="bg-white">
                            <SelectValue placeholder="Select project" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="">No Project</SelectItem>
                          {projects?.map((project) => (
                            <SelectItem key={project.id} value={project.id.toString()}>
                              {project.name} {project.department && `(${project.department.name})`}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Description */}
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Describe the critical item..."
                          className="min-h-[80px] bg-white resize-none"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Status and Priority */}
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Status</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger className="bg-white">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="in_progress">In Progress</SelectItem>
                            <SelectItem value="completed">Completed</SelectItem>
                            <SelectItem value="blocked">Blocked</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="criticalityLevel"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Priority</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger className="bg-white">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="low">Low</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="high">High</SelectItem>
                            <SelectItem value="critical">Critical</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Additional Fields */}
                <FormField
                  control={form.control}
                  name="whatToDo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>What To Do</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="What needs to be done..."
                          className="min-h-[60px] bg-white resize-none"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="resourcesNeeded"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Resources Needed</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Resources needed..."
                          className="bg-white"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Action Buttons */}
                <div className="flex justify-end space-x-2 pt-4">
                  <Button type="button" variant="outline" onClick={onClose}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createMutation.isPending || updateMutation.isPending}
                    className="bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700"
                  >
                    {createMutation.isPending || updateMutation.isPending
                      ? "Saving..."
                      : editingItem
                      ? "Update Item"
                      : "Create Item"}
                  </Button>
                </div>
              </form>
            </Form>
          </div>

          {/* Lead Items Section */}
          {selectedLead && (
            <div className="border-l border-slate-200 pl-6">
              <Card className="h-full">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center">
                    <User className="mr-2 h-4 w-4 text-purple-600" />
                    {selectedLead}'s Items
                    <Badge variant="outline" className="ml-2">
                      {new Date(selectedDate).toLocaleDateString()}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="h-[400px] overflow-y-auto px-6 pb-6">
                    {leadItems && leadItems.length > 0 ? (
                      <div className="space-y-3">
                        {leadItems.map((item) => (
                          <div
                            key={item.id}
                            className="border border-slate-200 rounded-lg p-3 bg-gradient-to-r from-slate-50 to-white hover:shadow-sm transition-shadow"
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center space-x-2">
                                <Badge className={getStatusColor(item.status)}>
                                  {item.status.replace("_", " ")}
                                </Badge>
                                <Badge className={getCriticalityColor(item.criticalityLevel)}>
                                  {item.criticalityLevel}
                                </Badge>
                              </div>
                            </div>
                            
                            <p className="text-sm text-slate-700 mb-2 leading-relaxed">
                              {item.description}
                            </p>
                            
                            {item.project && (
                              <div className="flex items-center text-xs text-slate-500">
                                <Briefcase className="mr-1 h-3 w-3" />
                                {item.project.name}
                                {item.project.department && (
                                  <span className="ml-1">({item.project.department.name})</span>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-32 text-slate-500">
                        <Clock className="h-8 w-8 mb-2" />
                        <p>No items for this lead on selected date</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}