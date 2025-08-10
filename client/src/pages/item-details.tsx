import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { ArrowLeft, Calendar, User, Building, AlertTriangle, CheckCircle, Clock, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";

export default function ItemDetails() {
  const [match, params] = useRoute("/items/:filter/:date?");
  const { isAuthenticated } = useAuth();
  
  if (!match || !isAuthenticated) {
    return null;
  }

  const { filter, date } = params;
  const selectedDate = date || new Date().toISOString().split('T')[0];

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/critical-items', { date: selectedDate }],
    queryFn: async () => {
      const response = await fetch(`/api/critical-items?date=${selectedDate}`, {
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return await response.json();
    },
  });

  const filteredItems = items.filter((item: any) => {
    switch (filter) {
      case 'total':
        return true;
      case 'completed':
        return item.status === 'completed';
      case 'pending':
        return item.status === 'pending' || item.status === 'in-progress';
      case 'high-priority':
        return item.criticality === 'high' || item.criticalityLevel === 'high' || item.criticalityLevel === 'critical';
      default:
        return true;
    }
  });

  const getFilterTitle = () => {
    switch (filter) {
      case 'total':
        return 'All Critical Items';
      case 'completed':
        return 'Completed Items';
      case 'pending':
        return 'Pending Items';
      case 'high-priority':
        return 'High Priority Items';
      default:
        return 'Critical Items';
    }
  };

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
        return 'bg-red-100 text-red-800 border-red-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-blue-200 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button 
                variant="ghost" 
                onClick={() => window.history.back()}
                className="text-blue-600 hover:text-blue-800"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{getFilterTitle()}</h1>
                <p className="text-gray-600 flex items-center mt-1">
                  <Calendar className="h-4 w-4 mr-2" />
                  {new Date(selectedDate).toLocaleDateString('en-US', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                  })}
                </p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-blue-600">{filteredItems.length}</div>
              <div className="text-sm text-gray-500">
                {filter === 'total' ? 'Total Items' : 
                 filter === 'completed' ? 'Completed' :
                 filter === 'pending' ? 'Pending' : 'High Priority'}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        {filteredItems.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <div className="text-gray-400 mb-4">
                <Target className="h-16 w-16 mx-auto" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No items found</h3>
              <p className="text-gray-500">
                No {filter === 'total' ? '' : filter} items for the selected date.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {filteredItems.map((item: any) => (
              <Card key={item.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg mb-2">{item.description}</CardTitle>
                      <div className="flex items-center space-x-4 text-sm text-gray-600">
                        <div className="flex items-center">
                          <User className="h-4 w-4 mr-1" />
                          {item.leadName}
                        </div>
                        {item.projectName && (
                          <div className="flex items-center">
                            <Building className="h-4 w-4 mr-1" />
                            {item.projectName}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge className={getStatusColor(item.status)}>
                        {item.status === 'completed' && <CheckCircle className="h-3 w-3 mr-1" />}
                        {item.status === 'in-progress' && <Clock className="h-3 w-3 mr-1" />}
                        {item.status === 'pending' && <AlertTriangle className="h-3 w-3 mr-1" />}
                        {item.status}
                      </Badge>
                      <Badge className={getCriticalityColor(item.criticality)}>
                        {item.criticality} priority
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                
                <CardContent className="pt-0">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    {item.targetDate && (
                      <div>
                        <span className="font-medium text-gray-700">Target Date:</span>
                        <div className="text-gray-600">
                          {new Date(item.targetDate).toLocaleDateString()}
                        </div>
                      </div>
                    )}
                    
                    {item.completionDate && (
                      <div>
                        <span className="font-medium text-gray-700">Completed:</span>
                        <div className="text-green-600">
                          {new Date(item.completionDate).toLocaleDateString()}
                        </div>
                      </div>
                    )}
                    
                    {item.resourcesRequired && (
                      <div>
                        <span className="font-medium text-gray-700">Resources:</span>
                        <div className="text-gray-600">{item.resourcesRequired}</div>
                      </div>
                    )}
                  </div>
                  
                  {item.remarks && (
                    <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                      <span className="font-medium text-gray-700">Remarks:</span>
                      <div className="text-gray-600 mt-1">{item.remarks}</div>
                    </div>
                  )}
                  
                  <div className="mt-4 pt-3 border-t border-gray-100 flex justify-between items-center text-xs text-gray-500">
                    <div>
                      Created: {new Date(item.createdAt).toLocaleDateString()}
                    </div>
                    {item.updatedAt && item.updatedAt !== item.createdAt && (
                      <div>
                        Updated: {new Date(item.updatedAt).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}