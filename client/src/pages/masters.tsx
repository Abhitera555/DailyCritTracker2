import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest } from "@/lib/queryClient";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Plus, 
  Edit, 
  Trash2, 
  Building2, 
  User, 
  Users, 
  Calendar,
  Search,
  Settings,
  Mail
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { insertDepartmentSchema, insertProjectSchema, leadNameSchema } from "@shared/schema";
import { z } from "zod";

import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header-fixed";
import EmailRecipientsManager from "@/components/email/email-recipients-manager";

interface Project {
  id: number;
  name: string;
  departmentId: number;
  isActive?: boolean;
  department?: {
    id: number;
    name: string;
    isActive?: boolean;
  };
  createdAt: string;
}

interface Department {
  id: number;
  name: string;
  isActive?: boolean;
  createdAt: string;
}

interface LeadName {
  id?: number;
  name: string;
  count?: number;
  lastUsed?: string;
}

export default function Masters() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const queryClient = useQueryClient();
  
  const [activeTab, setActiveTab] = useState('projects');
  const [isAddProjectOpen, setIsAddProjectOpen] = useState(false);
  const [isAddDepartmentOpen, setIsAddDepartmentOpen] = useState(false);
  const [isAddLeadOpen, setIsAddLeadOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [newProject, setNewProject] = useState({ name: "", departmentId: 0 });
  const [newDepartment, setNewDepartment] = useState({ name: "" });
  const [newLeadName, setNewLeadName] = useState("");

  // Form configurations with validation
  const departmentForm = useForm<z.infer<typeof insertDepartmentSchema>>({
    resolver: zodResolver(insertDepartmentSchema),
    defaultValues: { name: "" }
  });

  const projectForm = useForm<z.infer<typeof insertProjectSchema>>({
    resolver: zodResolver(insertProjectSchema),
    defaultValues: { name: "", departmentId: 0 }
  });

  const leadNameForm = useForm<{ name: string }>({
    resolver: zodResolver(z.object({ name: leadNameSchema })),
    defaultValues: { name: "" }
  });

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

  // Fetch data
  const { data: projects } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    enabled: isAuthenticated,
  });

  const { data: departments } = useQuery<Department[]>({
    queryKey: ['/api/departments'],
    enabled: isAuthenticated,
  });

  const { data: leadNames } = useQuery<string[]>({
    queryKey: ['/api/lead-names'],
    enabled: isAuthenticated,
  });

  // Form submit handlers
  const handleCreateProject = (data: z.infer<typeof insertProjectSchema>) => {
    createProjectMutation.mutate(data);
  };

  const handleCreateDepartment = (data: z.infer<typeof insertDepartmentSchema>) => {
    createDepartmentMutation.mutate(data);
  };

  const handleCreateLeadName = (data: { name: string }) => {
    createLeadNameMutation.mutate(data.name);
  };

  // Mutations
  const createProjectMutation = useMutation({
    mutationFn: async (project: { name: string; departmentId: number }) => {
      await apiRequest('POST', '/api/projects', project);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      setIsAddProjectOpen(false);
      projectForm.reset();
      toast({
        title: "Success",
        description: "Project created successfully",
      });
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
        description: error.message || "Failed to create project",
        variant: "destructive",
      });
    },
  });

  const createDepartmentMutation = useMutation({
    mutationFn: async (department: { name: string }) => {
      await apiRequest('POST', '/api/departments', department);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/departments'] });
      setIsAddDepartmentOpen(false);
      departmentForm.reset();
      toast({
        title: "Success",
        description: "Department created successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create department",
        variant: "destructive",
      });
    },
  });

  const createLeadNameMutation = useMutation({
    mutationFn: async (name: string) => {
      await apiRequest('POST', '/api/lead-names', { name });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/lead-names'] });
      setIsAddLeadOpen(false);
      leadNameForm.reset();
      toast({
        title: "Success",
        description: "Lead name added successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add lead name",
        variant: "destructive",
      });
    },
  });

  const deleteLeadNameMutation = useMutation({
    mutationFn: async (name: string) => {
      await apiRequest('DELETE', `/api/lead-names/${encodeURIComponent(name)}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/lead-names'] });
      toast({
        title: "Success",
        description: "Lead name deleted successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete lead name",
        variant: "destructive",
      });
    },
  });

  const updateProjectMutation = useMutation({
    mutationFn: async (project: Project) => {
      await apiRequest('PUT', `/api/projects/${project.id}`, {
        name: project.name,
        departmentId: project.departmentId,
        isActive: project.isActive
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      setEditingProject(null);
      toast({
        title: "Success",
        description: "Project updated successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update project",
        variant: "destructive",
      });
    },
  });

  const updateDepartmentMutation = useMutation({
    mutationFn: async (department: Department) => {
      await apiRequest('PUT', `/api/departments/${department.id}`, {
        name: department.name,
        isActive: department.isActive
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/departments'] });
      setEditingDepartment(null);
      toast({
        title: "Success",
        description: "Department updated successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update department",
        variant: "destructive",
      });
    },
  });

  // Filter data based on search
  const filteredProjects = projects?.filter(project =>
    project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    project.department?.name.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  const filteredDepartments = departments?.filter(dept =>
    dept.name.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  const filteredLeadNames = leadNames?.filter(name =>
    name.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
      </div>
    );
  }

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
            {/* Page Header */}
            <div className="mb-8">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent">
                    Master Data Management
                  </h1>
                  <p className="text-slate-600 mt-2">Manage projects, departments, and lead names</p>
                </div>
                <div className="flex items-center space-x-4">
                  {/* Search */}
                  <div className="relative">
                    <Input
                      type="text"
                      placeholder="Search master data..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-80 pl-10 pr-4 border-slate-200 bg-white/60 focus:bg-white focus:border-purple-300"
                    />
                    <Search className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
                  </div>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="mb-6">
              <div className="flex space-x-1 bg-white/60 p-1 rounded-xl border border-slate-200">
                {[
                  { id: 'projects', label: 'Projects', icon: Building2 },
                  { id: 'departments', label: 'Departments', icon: Users },
                  { id: 'leads', label: 'Lead Names', icon: User },
                  { id: 'emails', label: 'Email Recipients', icon: Mail },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center px-4 py-2 rounded-lg transition-all duration-200 ${
                      activeTab === tab.id
                        ? 'bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-md'
                        : 'text-slate-600 hover:bg-white/80'
                    }`}
                  >
                    <tab.icon className="mr-2 h-4 w-4" />
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Projects Tab Content */}
            {activeTab === 'projects' && (
              <Card className="border-0 shadow-lg bg-white/60 backdrop-blur-sm rounded-2xl">
                <CardHeader className="border-b border-slate-200/60">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xl font-bold text-slate-800 flex items-center">
                      <Building2 className="mr-2 h-5 w-5 text-purple-600" />
                      Projects Management
                    </CardTitle>
                    <Button
                      onClick={() => setIsAddProjectOpen(true)}
                      className="bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700"
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Add Project
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Project Name</TableHead>
                          <TableHead>Department</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Created Date</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredProjects.map((project) => (
                          <TableRow key={project.id}>
                            <TableCell className="font-medium">{project.name}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="bg-blue-50 text-blue-700">
                                {project.department?.name || 'No Department'}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-2">
                                <Switch
                                  checked={project.isActive ?? true}
                                  onCheckedChange={(checked) => 
                                    updateProjectMutation.mutate({ ...project, isActive: checked })
                                  }
                                  disabled={updateProjectMutation.isPending}
                                />
                                <span className="text-sm text-gray-600">
                                  {project.isActive ?? true ? 'Active' : 'Inactive'}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              {new Date(project.createdAt).toLocaleDateString()}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setEditingProject(project)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                        {filteredProjects.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                              No projects found
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Departments Tab Content */}
            {activeTab === 'departments' && (
              <Card className="border-0 shadow-lg bg-white/60 backdrop-blur-sm rounded-2xl">
                <CardHeader className="border-b border-slate-200/60">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xl font-bold text-slate-800 flex items-center">
                      <Users className="mr-2 h-5 w-5 text-purple-600" />
                      Departments Management
                    </CardTitle>
                    <Button
                      onClick={() => setIsAddDepartmentOpen(true)}
                      className="bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700"
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Add Department
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Department Name</TableHead>
                          <TableHead>Projects Count</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Created Date</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredDepartments.map((department) => (
                          <TableRow key={department.id}>
                            <TableCell className="font-medium">{department.name}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="bg-green-50 text-green-700">
                                {projects?.filter(p => p.departmentId === department.id).length || 0} projects
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-2">
                                <Switch
                                  checked={department.isActive ?? true}
                                  onCheckedChange={(checked) => 
                                    updateDepartmentMutation.mutate({ ...department, isActive: checked })
                                  }
                                  disabled={updateDepartmentMutation.isPending}
                                />
                                <span className="text-sm text-gray-600">
                                  {department.isActive ?? true ? 'Active' : 'Inactive'}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              {new Date(department.createdAt).toLocaleDateString()}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setEditingDepartment(department)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                        {filteredDepartments.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                              No departments found
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Lead Names Tab Content */}
            {activeTab === 'leads' && (
              <Card className="border-0 shadow-lg bg-white/60 backdrop-blur-sm rounded-2xl">
                <CardHeader className="border-b border-slate-200/60">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xl font-bold text-slate-800 flex items-center">
                      <User className="mr-2 h-5 w-5 text-purple-600" />
                      Lead Names Management
                    </CardTitle>
                    <Button
                      onClick={() => setIsAddLeadOpen(true)}
                      className="bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700"
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Add Lead Name
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredLeadNames.map((name) => (
                      <div
                        key={name}
                        className="bg-gradient-to-r from-slate-50 to-white p-4 rounded-xl border border-slate-200 hover:shadow-md transition-all duration-200"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center">
                            <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-indigo-600 rounded-full flex items-center justify-center text-white text-sm font-medium">
                              {name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                            </div>
                            <div className="ml-3">
                              <p className="font-medium text-slate-800">{name}</p>
                              <p className="text-sm text-slate-500">Lead Name</p>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteLeadNameMutation.mutate(name)}
                            disabled={deleteLeadNameMutation.isPending}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                    {filteredLeadNames.length === 0 && (
                      <div className="col-span-full text-center py-8 text-slate-500">
                        No lead names found
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Email Recipients Tab Content */}
            {activeTab === 'emails' && (
              <EmailRecipientsManager />
            )}

            {/* Add Project Modal */}
            <Dialog open={isAddProjectOpen} onOpenChange={setIsAddProjectOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Project</DialogTitle>
                  <DialogDescription>Create a new project for your organization.</DialogDescription>
                </DialogHeader>
                <Form {...projectForm}>
                  <form onSubmit={projectForm.handleSubmit(handleCreateProject)} className="space-y-4">
                    <FormField
                      control={projectForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Project Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter project name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={projectForm.control}
                      name="departmentId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Department</FormLabel>
                          <Select
                            onValueChange={(value) => field.onChange(Number(value))}
                            value={field.value?.toString()}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select department" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {departments?.map((dept) => (
                                <SelectItem key={dept.id} value={dept.id.toString()}>
                                  {dept.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="flex justify-end space-x-2 pt-4">
                      <Button variant="outline" onClick={() => setIsAddProjectOpen(false)} type="button">
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={createProjectMutation.isPending}
                      >
                        {createProjectMutation.isPending ? "Creating..." : "Create Project"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>

            {/* Add Department Modal */}
            <Dialog open={isAddDepartmentOpen} onOpenChange={setIsAddDepartmentOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Department</DialogTitle>
                  <DialogDescription>Create a new department for your organization.</DialogDescription>
                </DialogHeader>
                <Form {...departmentForm}>
                  <form onSubmit={departmentForm.handleSubmit(handleCreateDepartment)} className="space-y-4">
                    <FormField
                      control={departmentForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Department Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter department name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="flex justify-end space-x-2 pt-4">
                      <Button variant="outline" onClick={() => setIsAddDepartmentOpen(false)} type="button">
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={createDepartmentMutation.isPending}
                      >
                        {createDepartmentMutation.isPending ? "Creating..." : "Create Department"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>

            {/* Add Lead Name Modal */}
            <Dialog open={isAddLeadOpen} onOpenChange={setIsAddLeadOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Lead Name</DialogTitle>
                  <DialogDescription>Add a new lead name to the master list.</DialogDescription>
                </DialogHeader>
                <Form {...leadNameForm}>
                  <form onSubmit={leadNameForm.handleSubmit(handleCreateLeadName)} className="space-y-4">
                    <FormField
                      control={leadNameForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Lead Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter lead name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="flex justify-end space-x-2 pt-4">
                      <Button variant="outline" onClick={() => setIsAddLeadOpen(false)} type="button">
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={createLeadNameMutation.isPending}
                      >
                        {createLeadNameMutation.isPending ? "Adding..." : "Add Lead Name"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>

            {/* Edit Project Modal */}
            {editingProject && (
              <Dialog open={!!editingProject} onOpenChange={() => setEditingProject(null)}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit Project</DialogTitle>
                    <DialogDescription>Update the project information.</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium">Project Name</label>
                      <Input
                        value={editingProject.name}
                        onChange={(e) => setEditingProject({ ...editingProject, name: e.target.value })}
                        placeholder="Enter project name"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Department</label>
                      <Select
                        value={editingProject.departmentId.toString()}
                        onValueChange={(value) => setEditingProject({ ...editingProject, departmentId: Number(value) })}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue placeholder="Select department" />
                        </SelectTrigger>
                        <SelectContent>
                          {departments?.map((dept) => (
                            <SelectItem key={dept.id} value={dept.id.toString()}>
                              {dept.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex justify-end space-x-2 pt-4">
                      <Button variant="outline" onClick={() => setEditingProject(null)}>
                        Cancel
                      </Button>
                      <Button
                        onClick={() => updateProjectMutation.mutate(editingProject)}
                        disabled={updateProjectMutation.isPending}
                      >
                        {updateProjectMutation.isPending ? "Updating..." : "Update Project"}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            )}

            {/* Edit Department Dialog */}
            {editingDepartment && (
              <Dialog open={!!editingDepartment} onOpenChange={() => setEditingDepartment(null)}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit Department</DialogTitle>
                    <DialogDescription>
                      Update the department information below.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium">Department Name</label>
                      <Input
                        value={editingDepartment.name}
                        onChange={(e) => setEditingDepartment({ ...editingDepartment, name: e.target.value })}
                        placeholder="Enter department name"
                        className="mt-1"
                      />
                    </div>
                    <div className="flex justify-end space-x-2 pt-4">
                      <Button variant="outline" onClick={() => setEditingDepartment(null)}>
                        Cancel
                      </Button>
                      <Button
                        onClick={() => updateDepartmentMutation.mutate(editingDepartment)}
                        disabled={updateDepartmentMutation.isPending}
                      >
                        {updateDepartmentMutation.isPending ? "Updating..." : "Update Department"}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            )}

            {/* Email Recipients Tab Content */}
            {activeTab === 'emails' && (
              <div className="space-y-6">
                <EmailRecipientsManager />
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}