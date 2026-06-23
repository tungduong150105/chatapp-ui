export const conversationsQueryKey = (userId: string) => ['conversations', userId] as const;

export const userProfileQueryKey = (userId: string) => ['user-profile', userId] as const;
