import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useUser } from '../context/UserContext';
import { getApiConfig, getConversation } from '../lib/api';
import { conversationsQueryKey } from '../lib/queryKeys';
import { openDirectConversation } from '../lib/openConversation';
import type { OpenDmLocationState } from '../lib/types';
import { isValidUserId } from '../lib/userId';
import { MessageThread } from './MessageThread';

type ThreadPageProps = {
  apiMissing: boolean;
};

export function ThreadPage({ apiMissing }: ThreadPageProps) {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { userId } = useUser();
  const pendingPeer = (location.state as OpenDmLocationState | null)?.pendingPeer;
  const isOpening = id === '_open' && Boolean(pendingPeer);
  const [openError, setOpenError] = useState<string | null>(null);
  const openingPeerRef = useRef<string | null>(null);

  const api = getApiConfig();
  const ctx =
    api && userId && isValidUserId(userId)
      ? { baseUrl: api.baseUrl, internalToken: api.internalToken, userId }
      : null;

  useEffect(() => {
    if (!isOpening || !ctx || !pendingPeer) {
      openingPeerRef.current = null;
      return;
    }
    if (openingPeerRef.current === pendingPeer.id) {
      return;
    }
    openingPeerRef.current = pendingPeer.id;
    let cancelled = false;
    void (async () => {
      try {
        const conv = await openDirectConversation(ctx, pendingPeer.id, queryClient);
        if (cancelled) {
          return;
        }
        navigate(`/c/${conv.id}`, { replace: true });
      } catch (error: unknown) {
        if (!cancelled) {
          openingPeerRef.current = null;
          setOpenError(error instanceof Error ? error.message : 'Failed to open conversation');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpening, ctx, pendingPeer, queryClient, navigate]);

  const conversationId = isOpening ? null : id;

  const q = useQuery({
    queryKey: ['conversation', conversationId, userId],
    queryFn: () => getConversation(ctx!, conversationId!),
    enabled: Boolean(ctx && conversationId && !apiMissing && !isOpening),
  });

  if (isOpening) {
    return (
      <MessageThread
        apiMissing={apiMissing}
        conversation={undefined}
        conversationsQueryKey={conversationsQueryKey(userId)}
        pendingPeer={pendingPeer}
        isOpening
        openError={openError}
        onOpenErrorDismiss={() => navigate('/')}
      />
    );
  }

  return (
    <MessageThread
      apiMissing={apiMissing}
      conversation={q.data}
      conversationsQueryKey={conversationsQueryKey(userId)}
    />
  );
}
