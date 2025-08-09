import { Card, CardContent } from "@/components/ui/card";
import { 
  ClipboardList, 
  AlertCircle, 
  CheckCircle, 
  Clock 
} from "lucide-react";

interface StatsCardsProps {
  stats?: {
    todayItems: number;
    highPriority: number;
    completed: number;
    overdue: number;
  };
}

export default function StatsCards({ stats }: StatsCardsProps) {
  const cardData = [
    {
      title: "Today's Items",
      value: stats?.todayItems || 0,
      icon: ClipboardList,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      title: "High Priority",
      value: stats?.highPriority || 0,
      icon: AlertCircle,
      color: "text-red-600",
      bgColor: "bg-red-50",
    },
    {
      title: "Completed",
      value: stats?.completed || 0,
      icon: CheckCircle,
      color: "text-green-600",
      bgColor: "bg-green-50",
    },
    {
      title: "Overdue",
      value: stats?.overdue || 0,
      icon: Clock,
      color: "text-orange-600",
      bgColor: "bg-orange-50",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
      {cardData.map((card, index) => (
        <Card key={index} className="border-0 shadow-lg bg-white/60 backdrop-blur-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 mb-2">{card.title}</p>
                <p className={`text-3xl font-bold ${card.color}`}>{card.value}</p>
              </div>
              <div className={`${card.bgColor} p-4 rounded-2xl shadow-inner`}>
                <card.icon className={`${card.color} h-6 w-6`} />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
