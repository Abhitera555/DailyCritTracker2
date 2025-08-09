import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Download, Mail, Filter, AlertCircle, Clock, CheckCircle, XCircle, Search, RefreshCw } from "lucide-react";
import { CRITICALITY_LEVELS, STATUS_OPTIONS } from "@/types";
// import EmailModal from "./email-modal";

interface FiltersBarProps {
  defaultDate?: string;
  onFiltersChange?: (filters: any) => void;
}

export default function FiltersBar({ defaultDate, onFiltersChange }: FiltersBarProps) {
  const [filters, setFilters] = useState({
    department: "all",
    project: "all",
    criticality: "all",
    status: "all",
    date: defaultDate || "",
    search: "",
  });
  
  const [appliedFilters, setAppliedFilters] = useState({
    department: "all",
    project: "all",
    criticality: "all",
    status: "all",
    date: defaultDate || "",
    search: "",
  });
  
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);

  const { data: departments } = useQuery({
    queryKey: ['/api/departments'],
    retry: false,
  });

  const { data: projects } = useQuery({
    queryKey: ['/api/projects'],
    retry: false,
  });

  useEffect(() => {
    if (defaultDate) {
      setFilters(prev => ({ ...prev, date: defaultDate }));
    }
  }, [defaultDate]);

  useEffect(() => {
    // Convert "all" values to empty strings for the API
    const apiFilters = {
      ...appliedFilters,
      department: appliedFilters.department === "all" ? "" : appliedFilters.department,
      project: appliedFilters.project === "all" ? "" : appliedFilters.project,
      criticality: appliedFilters.criticality === "all" ? "" : appliedFilters.criticality,
      status: appliedFilters.status === "all" ? "" : appliedFilters.status,
      search: appliedFilters.search.trim(),
    };
    onFiltersChange?.(apiFilters);
  }, [appliedFilters, onFiltersChange]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const applyFilters = () => {
    setAppliedFilters(filters);
  };

  const clearAllFilters = () => {
    const clearedFilters = { 
      criticality: "all", 
      status: "all", 
      search: "", 
      department: "all", 
      project: "all",
      date: defaultDate || ""
    };
    setFilters(clearedFilters);
    setAppliedFilters(clearedFilters);
  };

  const hasUnappliedChanges = JSON.stringify(filters) !== JSON.stringify(appliedFilters);

  const quickFilters = [
    { 
      label: "High Priority", 
      icon: AlertCircle, 
      action: () => handleFilterChange('criticality', 'high'),
      active: filters.criticality === 'high',
      applied: appliedFilters.criticality === 'high',
      color: "bg-red-100 text-red-700 border-red-200 hover:bg-red-200" 
    },
    { 
      label: "Critical", 
      icon: AlertCircle, 
      action: () => handleFilterChange('criticality', 'critical'),
      active: filters.criticality === 'critical',
      applied: appliedFilters.criticality === 'critical',
      color: "bg-red-100 text-red-700 border-red-200 hover:bg-red-200" 
    },
    { 
      label: "Pending", 
      icon: Clock, 
      action: () => handleFilterChange('status', 'pending'),
      active: filters.status === 'pending',
      applied: appliedFilters.status === 'pending',
      color: "bg-orange-100 text-orange-700 border-orange-200 hover:bg-orange-200" 
    },
    { 
      label: "In Progress", 
      icon: Clock, 
      action: () => handleFilterChange('status', 'in_progress'),
      active: filters.status === 'in_progress',
      applied: appliedFilters.status === 'in_progress',
      color: "bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-200" 
    },
    { 
      label: "Completed", 
      icon: CheckCircle, 
      action: () => handleFilterChange('status', 'completed'),
      active: filters.status === 'completed',
      applied: appliedFilters.status === 'completed',
      color: "bg-green-100 text-green-700 border-green-200 hover:bg-green-200" 
    },
  ];

  return (
    <>
      <Card className="border border-gray-200 mb-6">
        <CardContent className="p-4">
          {/* Status indicator for unapplied changes */}
          {hasUnappliedChanges && (
            <div className="flex items-center gap-2 mb-3 p-2 bg-yellow-50 border border-yellow-200 rounded-md">
              <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse"></div>
              <span className="text-sm text-yellow-800 font-medium">
                You have unapplied filter changes. Click "Apply Filters" to update the results.
              </span>
            </div>
          )}
          
          {/* Quick Filter Buttons */}
          <div className="flex flex-wrap items-center gap-2 mb-4 pb-4 border-b border-gray-200">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <Filter className="h-4 w-4" />
              Quick Filters:
            </div>
            {quickFilters.map((filter) => {
              const Icon = filter.icon;
              const isChanged = filter.active !== filter.applied;
              return (
                <Button
                  key={filter.label}
                  variant="outline"
                  size="sm"
                  onClick={filter.action}
                  className={`h-8 text-xs relative ${
                    filter.applied 
                      ? `${filter.color} ring-2 ring-blue-300` 
                      : filter.active 
                        ? `${filter.color} ring-1 ring-gray-300` 
                        : 'bg-white hover:bg-gray-50'
                  }`}
                >
                  <Icon className="mr-1 h-3 w-3" />
                  {filter.label}
                  {isChanged && (
                    <div className="absolute -top-1 -right-1 w-2 h-2 bg-orange-500 rounded-full"></div>
                  )}
                </Button>
              );
            })}
            <Button
              variant="outline"
              size="sm"
              onClick={clearAllFilters}
              className="h-8 text-xs bg-white hover:bg-gray-50"
            >
              <XCircle className="mr-1 h-3 w-3" />
              Clear All
            </Button>
            <Button
              onClick={applyFilters}
              disabled={!hasUnappliedChanges}
              size="sm"
              className={`h-8 text-xs ${hasUnappliedChanges 
                ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <RefreshCw className="mr-1 h-3 w-3" />
              Apply Filters
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              {/* Search Input */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search items..."
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  className="pl-10 w-[200px]"
                />
              </div>
              <Select
                value={filters.department}
                onValueChange={(value) => handleFilterChange('department', value)}
              >
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {Array.isArray(departments) && departments.map((dept: any) => (
                    <SelectItem key={dept.id} value={dept.id.toString()}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Select
                value={filters.project}
                onValueChange={(value) => handleFilterChange('project', value)}
              >
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="All Projects" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Projects</SelectItem>
                  {Array.isArray(projects) && projects.map((project: any) => (
                    <SelectItem key={project.id} value={project.id.toString()}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Select
                value={filters.criticality}
                onValueChange={(value) => handleFilterChange('criticality', value)}
              >
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="All Priorities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priorities</SelectItem>
                  {CRITICALITY_LEVELS.map((level) => (
                    <SelectItem key={level.value} value={level.value}>
                      {level.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={filters.status}
                onValueChange={(value) => handleFilterChange('status', value)}
              >
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  {STATUS_OPTIONS.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Input
                type="date"
                value={filters.date}
                onChange={(e) => handleFilterChange('date', e.target.value)}
                className="w-[150px]"
              />
            </div>
            
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm">
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setIsEmailModalOpen(true)}
              >
                <Mail className="mr-2 h-4 w-4" />
                Email Items
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* <EmailModal
        isOpen={isEmailModalOpen}
        onClose={() => setIsEmailModalOpen(false)}
      /> */}
    </>
  );
}
