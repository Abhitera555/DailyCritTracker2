export interface CriticalityLevelConfig {
  value: 'low' | 'medium' | 'high' | 'critical';
  label: string;
  color: string;
  bgColor: string;
}

export interface StatusConfig {
  value: 'pending' | 'in_progress' | 'completed' | 'blocked';
  label: string;
  color: string;
  bgColor: string;
}

export const CRITICALITY_LEVELS: CriticalityLevelConfig[] = [
  { value: 'low', label: 'Low', color: 'text-green-600', bgColor: 'bg-green-100' },
  { value: 'medium', label: 'Medium', color: 'text-yellow-600', bgColor: 'bg-yellow-100' },
  { value: 'high', label: 'High', color: 'text-orange-600', bgColor: 'bg-orange-100' },
  { value: 'critical', label: 'Critical', color: 'text-red-600', bgColor: 'bg-red-100' },
];

export const STATUS_OPTIONS: StatusConfig[] = [
  { value: 'pending', label: 'Pending', color: 'text-gray-600', bgColor: 'bg-gray-100' },
  { value: 'in_progress', label: 'In Progress', color: 'text-blue-600', bgColor: 'bg-blue-100' },
  { value: 'completed', label: 'Completed', color: 'text-green-600', bgColor: 'bg-green-100' },
  { value: 'blocked', label: 'Blocked', color: 'text-red-600', bgColor: 'bg-red-100' },
];
