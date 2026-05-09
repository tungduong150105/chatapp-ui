import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';

import { useUser } from '../context/UserContext';
import { getApiConfig, getConversation } from '../lib/api';
import { conversationsQueryKey } from '../lib/queryKeys';
import { isValidUserId } from '../lib/userId';
import { MessageThread } from './MessageThread';

type ThreadPageProps = {
  apiMissing: boolean;
};

export function ThreadPage({ apiMissing }: ThreadPageProps) {
  const { id } = useParams<{ id: string }>();
  const { userId } = useUser();
  const api = getApiConfig();
  const ctx =
    api && userId && isValidUserId(userId)
      ? { baseUrl: api.baseUrl, internalToken: api.internalToken, userId }
      : null;

  const q = useQuery({
    queryKey: ['conversation', id, userId],
    queryFn: () => getConversation(ctx!, id!),
    enabled: Boolean(ctx && id && !apiMissing),
  });

  return (
    <MessageThread
      apiMissing={apiMissing}
      conversation={q.data}
      conversationsQueryKey={conversationsQueryKey(userId)}
    />
  );
}
