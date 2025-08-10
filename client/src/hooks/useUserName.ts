import { useQuery } from "@tanstack/react-query";

interface UserDetails {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
}

export function useUserName(userId: string | null | undefined) {
  const { data: userDetails } = useQuery({
    queryKey: [`/api/users/${userId}`],
    enabled: !!userId,
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes cache
  });

  const formatUserName = (details: UserDetails | undefined) => {
    if (!details) return userId || 'Unknown';
    
    const { firstName, lastName, email } = details;
    
    if (firstName && lastName) {
      return `${firstName} ${lastName}`;
    }
    
    if (firstName) {
      return firstName;
    }
    
    if (lastName) {
      return lastName;
    }
    
    if (email) {
      return email.split('@')[0]; // Use email username part
    }
    
    return userId || 'Unknown';
  };

  const getInitials = (details: UserDetails | undefined) => {
    if (!details) return userId ? userId.substring(0, 2).toUpperCase() : '?';
    
    const { firstName, lastName, email } = details;
    
    if (firstName && lastName) {
      return `${firstName[0]}${lastName[0]}`.toUpperCase();
    }
    
    if (firstName) {
      return firstName.substring(0, 2).toUpperCase();
    }
    
    if (lastName) {
      return lastName.substring(0, 2).toUpperCase();
    }
    
    if (email) {
      return email.substring(0, 2).toUpperCase();
    }
    
    return userId ? userId.substring(0, 2).toUpperCase() : '?';
  };

  return {
    userDetails: userDetails as UserDetails | undefined,
    userName: formatUserName(userDetails as UserDetails | undefined),
    userInitials: getInitials(userDetails as UserDetails | undefined),
    isLoading: !userDetails && !!userId
  };
}