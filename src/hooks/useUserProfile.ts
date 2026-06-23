import { useQuery } from '@tanstack/react-query';

import { getUserServiceConfig, getUser } from '../lib/userApi';
import { userProfileQueryKey } from '../lib/queryKeys';
import { isValidUserId } from '../lib/userId';

export function useUserProfile(userId: string | null | undefined) {
  const userSvc = getUserServiceConfig();

  return useQuery({
    queryKey: userProfileQueryKey(userId ?? ''),
    queryFn: () => getUser(userSvc!, userId!),
    enabled: Boolean(userSvc && userId && isValidUserId(userId)),
    staleTime: 5 * 60 * 1000,
  });
}
