import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
import { Calendar, Clock, AlertTriangle, User, Building2, Target } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

const formSchema = z.object({
  leadName: z.string().min(1, "Lead name is required"),
  description: z.string().min(1, "Description is required"),
  projectId: z.coerce.number().min(1, "Project is required"),
  whatIsDone: z.string().optional(),
  whatIsPending: z.string().optional(),
  startDate: z.string().optional(),
  completionDate: z.string().optional(),
  resourceRequirement: z.string().optional(),
  criticalityLevel: z.enum(['low', 'medium', 'high', 'critical']),
  meetingDate: z.string(),
  status: z.enum(['pending', 'in_progress', 'completed', 'on_hold']),
});

interface Project {
  id: number;
  name: string;
  departmentId: number;
}

interface ImprovedAddEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  item?: any;
  selectedDate: string;
}

const CRITICALITY_LEVELS = [
  { value: 'low', label: 'Low', color: 'bg-green-100 text-green-800', icon: Target },
  { value: 'medium', label: 'Medium', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
  { value: 'high', label: 'High', color: 'bg-orange-100 text-orange-800', icon: AlertTriangle },
  { value: 'critical', label: 'Critical', color: 'bg-red-100 text-red-800', icon: AlertTriangle },
];

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending', color: 'bg-gray-100 text-gray-800' },
  { value: 'in_progress', label: 'In Progress', color: 'bg-blue-100 text-blue-800' },
  { value: 'completed', label: 'Completed', color: 'bg-green-100 text-green-800' },
  { value: 'on_hold', label: 'On Hold', color: 'bg-yellow-100 text-yellow-800' },
];

export default function ImprovedAddEditModal({ isOpen, onClose, item, selectedDate }: ImprovedAddEditModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Fetch data for dropdowns
  const { data: projects } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    enabled: isOpen,
  });

  const { data: allLeadNames } = useQuery<string[]>({
    queryKey: ['/api/lead-names'],
    enabled: isOpen,
  });

  const { data: usedLeadNames } = useQuery<string[]>({
    queryKey: ['/api/lead-names/used', selectedDate],
    enabled: isOpen && !!selectedDate,
  });

  // Available lead names (exclude already used ones for the same date)
  const availableLeadNames = allLeadNames?.filter(name => 
    !usedLeadNames?.includes(name) || (item && item.leadName === name)
  ) || [];

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      leadName: "",
      description: "",
      projectId: 0,
      whatIsDone: "",
      whatIsPending: "",
      startDate: "",
      completionDate: "",
      resourceRequirement: "",
      criticalityLevel: "medium",
      meetingDate: selectedDate,
      status: "pending",
    },
  });

  useEffect(() => {
    if (item) {
      form.reset({
        leadName: item.leadName || "",
        description: item.description || "",
        projectId: item.projectId || 0,
        whatIsDone: item.whatIsDone || "",
        whatIsPending: item.whatIsPending || "",
        startDate: item.startDate ? item.startDate.split('T')[0] : "",
        completionDate: item.completionDate ? item.completionDate.split('T')[0] : "",
        resourceRequirement: item.resourceRequirement || "",
        criticalityLevel: item.criticalityLevel || "medium",
        meetingDate: item.meetingDate || selectedDate,
        status: item.status || "pending",
      });
    } else {
      form.reset({
        leadName: "",
        description: "",
        projectId: 0,
        whatIsDone: "",
        whatIsPending: "",
        startDate: "",
        completionDate: "",
        resourceRequirement: "",
        criticalityLevel: "medium",
        meetingDate: selectedDate,
        status: "pending",
      });
    }
  }, [item, selectedDate, form]);

  const mutation = useMutation({
    mutationFn: async (data: z.infer<typeof formSchema>) => {
      const url = item ? `/api/critical-items/${item.id}` : '/api/critical-items';
      const method = item ? 'PUT' : 'POST';
      return await apiRequest(url, { method, body: data });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: `Critical item ${item ? 'updated' : 'created'} successfully`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/critical-items'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/lead-names/used'] });
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || `Failed to ${item ? 'update' : 'create'} critical item`,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    mutation.mutate(data);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="space-y-3 pb-6">
          <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">
            {item ? 'Edit Critical Item' : 'Add New Critical Item'}
          </DialogTitle>
          <DialogDescription className="text-slate-600">
            {item ? 'Update the details of this critical item.' : 'Create a new critical item for daily tracking.'}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Basic Information */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-xl border border-blue-100">
              <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center">
                <User className="mr-2 h-5 w-5 text-blue-600" />
                Basic Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="leadName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">Lead Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Enter lead name"
                          className="border-slate-200 focus:border-blue-300"
                          {...field}
                        />
                      </FormControl>
                      {availableLeadNames.length > 0 && (
                        <div className="mt-2">
                          <p className="text-xs text-slate-500 mb-1">Available leads:</p>
                          <div className="flex flex-wrap gap-1">
                            {availableLeadNames.slice(0, 5).map((name) => (
                              <Badge 
                                key={name} 
                                variant="outline" 
                                className="cursor-pointer text-xs"
                                onClick={() => field.onChange(name)}
                              >
                                {name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="projectId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">Project</FormLabel>
                      <Select 
                        value={field.value ? field.value.toString() : ""} 
                        onValueChange={(value) => field.onChange(Number(value))}
                      >
                        <FormControl>
                          <SelectTrigger className="border-slate-200 focus:border-blue-300">
                            <SelectValue placeholder="Select a project" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {projects?.map((project) => (
                            <SelectItem key={project.id} value={project.id.toString()}>
                              <div className="flex items-center">
                                <Building2 className="mr-2 h-4 w-4 text-slate-500" />
                                {project.name}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Description */}
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-6 rounded-xl border border-green-100">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Description</h3>
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Textarea
                        placeholder="Describe the critical item in detail..."
                        className="min-h-[100px] border-slate-200 focus:border-green-300"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Progress Details */}
            <div className="bg-gradient-to-r from-purple-50 to-pink-50 p-6 rounded-xl border border-purple-100">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Progress Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="whatIsDone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">What is Done</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="List completed tasks..."
                          className="border-slate-200 focus:border-purple-300"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="whatIsPending"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">What is Pending</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="List pending tasks..."
                          className="border-slate-200 focus:border-purple-300"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Dates and Timeline */}
            <div className="bg-gradient-to-r from-orange-50 to-yellow-50 p-6 rounded-xl border border-orange-100">
              <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center">
                <Calendar className="mr-2 h-5 w-5 text-orange-600" />
                Dates & Timeline
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <FormField
                  control={form.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">Start Date</FormLabel>
                      <FormControl>
                        <Input 
                          type="date" 
                          className="border-slate-200 focus:border-orange-300"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="completionDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">Expected Completion</FormLabel>
                      <FormControl>
                        <Input 
                          type="date" 
                          className="border-slate-200 focus:border-orange-300"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="meetingDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">Meeting Date</FormLabel>
                      <FormControl>
                        <Input 
                          type="date" 
                          className="border-slate-200 focus:border-orange-300"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Priority and Status */}
            <div className="bg-gradient-to-r from-red-50 to-rose-50 p-6 rounded-xl border border-red-100">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Priority & Status</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="criticalityLevel"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">Priority Level</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="border-slate-200 focus:border-red-300">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {CRITICALITY_LEVELS.map((level) => (
                            <SelectItem key={level.value} value={level.value}>
                              <div className="flex items-center">
                                <Badge className={`${level.color} mr-2`}>
                                  {level.label}
                                </Badge>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-slate-700">Status</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="border-slate-200 focus:border-red-300">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {STATUS_OPTIONS.map((status) => (
                            <SelectItem key={status.value} value={status.value}>
                              <div className="flex items-center">
                                <Badge className={`${status.color} mr-2`}>
                                  {status.label}
                                </Badge>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Resource Requirement */}
            <div className="bg-gradient-to-r from-teal-50 to-cyan-50 p-6 rounded-xl border border-teal-100">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Resource Requirements</h3>
              <FormField
                control={form.control}
                name="resourceRequirement"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Textarea
                        placeholder="Specify any resource requirements (people, tools, budget, etc.)..."
                        className="border-slate-200 focus:border-teal-300"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end space-x-3 pt-6 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="px-6"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={mutation.isPending}
                className="px-6 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700"
              >
                {mutation.isPending ? "Saving..." : (item ? "Update Item" : "Create Item")}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}