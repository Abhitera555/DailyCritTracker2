import { useState, useMemo } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { X, AlertTriangle } from "lucide-react";
import { CriticalItemWithProject } from "@shared/schema";

interface NotificationBarProps {
  items: CriticalItemWithProject[];
}

export default function NotificationBar({ items }: NotificationBarProps) {
  const [isDismissed, setIsDismissed] = useState(false);

  const highPriorityItems = useMemo(() => {
    return items.filter(item => item.criticalityLevel === 'high');
  }, [items]);

  if (isDismissed || highPriorityItems.length === 0) {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-red-500 to-rose-600 text-white px-4 py-3 shadow-lg">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-1 bg-white/20 rounded-full">
            <AlertTriangle className="h-5 w-5 text-yellow-200" />
          </div>
          <span className="font-semibold">High Priority Alert:</span>
          <span className="font-medium">
            {highPriorityItems.length} critical item{highPriorityItems.length !== 1 ? 's' : ''} require immediate attention
          </span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsDismissed(true)}
          className="text-white hover:text-gray-200 hover:bg-white/20 rounded-full"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
