import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { 
  LayoutDashboard, 
  List, 
  History, 
  BarChart3,
  Filter
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

export default function Sidebar() {
  const [location] = useLocation();

  const navigation = [
    { name: "Dashboard", href: "/", icon: LayoutDashboard },
    { name: "All Items", href: "/items", icon: List },
    { name: "History", href: "/history", icon: History },
    { name: "Reports", href: "/reports", icon: BarChart3 },
  ];

  return (
    <div className="w-64 bg-white shadow-lg border-r border-gray-200">
      {/* Logo Section */}
      <div className="p-6 border-b border-gray-200">
        <h1 className="text-xl font-bold text-gray-800">Critical Items</h1>
        <p className="text-sm text-gray-600 mt-1">Tracking System</p>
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
                  "flex items-center px-4 py-3 rounded-lg font-medium transition-colors",
                  isActive
                    ? "text-blue-600 bg-blue-50"
                    : "text-gray-700 hover:bg-gray-100"
                )}
              >
                <item.icon className="mr-3 h-5 w-5" />
                {item.name}
              </Link>
            );
          })}
        </div>
        
        {/* Filters Section */}
        <div className="px-4 mt-8">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
            Quick Filters
          </h3>
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Checkbox id="high-priority" />
              <label htmlFor="high-priority" className="text-sm text-gray-700">
                High Priority
              </label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox id="my-items" />
              <label htmlFor="my-items" className="text-sm text-gray-700">
                My Items
              </label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox id="overdue" />
              <label htmlFor="overdue" className="text-sm text-gray-700">
                Overdue
              </label>
            </div>
          </div>
        </div>
      </nav>
    </div>
  );
}
