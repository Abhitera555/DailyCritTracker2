import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useUserName } from "@/hooks/useUserName";

interface UserDisplayProps {
  userId: string | null | undefined;
  showAvatar?: boolean;
  className?: string;
}

export function UserDisplay({ userId, showAvatar = true, className = "" }: UserDisplayProps) {
  const { userName, userInitials, isLoading } = useUserName(userId);

  if (isLoading) {
    return (
      <div className={`flex items-center ${className}`}>
        {showAvatar && (
          <div className="h-6 w-6 mr-2 bg-gray-200 rounded-full animate-pulse" />
        )}
        <span className="text-gray-500">Loading...</span>
      </div>
    );
  }

  return (
    <div className={`flex items-center ${className}`}>
      {showAvatar && (
        <Avatar className="h-6 w-6 mr-2">
          <AvatarFallback className="text-xs bg-blue-100 text-blue-800">
            {userInitials}
          </AvatarFallback>
        </Avatar>
      )}
      <span className="text-sm text-gray-700">{userName}</span>
    </div>
  );
}