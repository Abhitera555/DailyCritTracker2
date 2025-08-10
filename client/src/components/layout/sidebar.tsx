import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { 
  LayoutDashboard, 
  List, 
  History, 
  BarChart3,
  Filter,
  Settings
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/hooks/useAuth";

interface SidebarProps {
  onFilterChange?: (filters: {
    highPriority: boolean;
    myItems: boolean;
    overdue: boolean;
  }) => void;
  activeFilters?: {
    highPriority: boolean;
    myItems: boolean;
    overdue: boolean;
  };
}

export default function Sidebar({ onFilterChange, activeFilters = { highPriority: false, myItems: false, overdue: false } }: SidebarProps) {
  const [location] = useLocation();
  const { user } = useAuth();

  const navigation = [
    { name: "Dashboard", href: "/", icon: LayoutDashboard },
    { name: "Critical Priority Items", href: "/items", icon: List },
    { name: "History", href: "/history", icon: History },
    { name: "Masters", href: "/masters", icon: Settings },
  ];

  return (
    <div className="w-64 bg-gradient-to-br from-slate-50 to-slate-100 border-r border-slate-200/60">
      {/* Logo Section */}
      <div className="p-6 border-b border-slate-200/60 bg-white/50 backdrop-blur-sm">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center">
            <List className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-800">CriticalTrack</h1>
            <p className="text-xs text-slate-500 font-medium">Management System</p>
          </div>
        </div>
      </div>
      
      {/* Navigation */}
      <nav className="mt-6">
        <div className="px-4 space-y-2">
          {navigation.map((item) => {
            const isActive = location === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "group flex items-center px-4 py-3 rounded-xl font-medium transition-all duration-200",
                  isActive
                    ? "text-white bg-gradient-to-r from-purple-500 to-indigo-600 shadow-lg shadow-purple-500/25"
                    : "text-slate-600 hover:text-slate-800 hover:bg-white/60 hover:shadow-sm"
                )}
              >
                <item.icon className={cn("mr-3 h-5 w-5 transition-transform duration-200", 
                  isActive ? "text-white" : "text-slate-500 group-hover:text-slate-700")} />
                {item.name}
              </Link>
            );
          })}
        </div>
        
        {/* Filters Section */}
        <div className="px-4 mt-8">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">
            Quick Filters
          </h3>
          <div className="space-y-3">
            <div className="flex items-center space-x-3 p-2 rounded-lg hover:bg-white/40 transition-colors">
              <Checkbox 
                id="high-priority" 
                checked={activeFilters.highPriority}
                onCheckedChange={(checked) => onFilterChange?.({ ...activeFilters, highPriority: !!checked })}
                className="data-[state=checked]:bg-red-500 data-[state=checked]:border-red-500" 
              />
              <label htmlFor="high-priority" className="text-sm text-slate-600 font-medium cursor-pointer">
                High Priority
              </label>
            </div>
            <div className="flex items-center space-x-3 p-2 rounded-lg hover:bg-white/40 transition-colors">
              <Checkbox 
                id="my-items" 
                checked={activeFilters.myItems}
                onCheckedChange={(checked) => onFilterChange?.({ ...activeFilters, myItems: !!checked })}
                className="data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500" 
              />
              <label htmlFor="my-items" className="text-sm text-slate-600 font-medium cursor-pointer">
                My Items
              </label>
            </div>
            <div className="flex items-center space-x-3 p-2 rounded-lg hover:bg-white/40 transition-colors">
              <Checkbox 
                id="overdue" 
                checked={activeFilters.overdue}
                onCheckedChange={(checked) => onFilterChange?.({ ...activeFilters, overdue: !!checked })}
                className="data-[state=checked]:bg-orange-500 data-[state=checked]:border-orange-500" 
              />
              <label htmlFor="overdue" className="text-sm text-slate-600 font-medium cursor-pointer">
                Overdue
              </label>
            </div>
          </div>
        </div>
      </nav>
    </div>
  );
}
