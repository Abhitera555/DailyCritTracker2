export interface CriticalityLevelConfig {
  value: 'high' | 'medium' | 'low';
  label: string;
  color: string;
  bgColor: string;
}

export interface StatusConfig {
  value: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  label: string;
  color: string;
  bgColor: string;
}

export const CRITICALITY_LEVELS: CriticalityLevelConfig[] = [
  { value: 'high', label: 'High', color: 'text-red-600', bgColor: 'bg-red-100' },
  { value: 'medium', label: 'Medium', color: 'text-orange-600', bgColor: 'bg-orange-100' },
  { value: 'low', label: 'Low', color: 'text-green-600', bgColor: 'bg-green-100' },
];

export const STATUS_OPTIONS: StatusConfig[] = [
  { value: 'pending', label: 'Pending', color: 'text-gray-600', bgColor: 'bg-gray-100' },
  { value: 'in_progress', label: 'In Progress', color: 'text-orange-600', bgColor: 'bg-orange-100' },
  { value: 'completed', label: 'Completed', color: 'text-green-600', bgColor: 'bg-green-100' },
  { value: 'cancelled', label: 'Cancelled', color: 'text-red-600', bgColor: 'bg-red-100' },
];
