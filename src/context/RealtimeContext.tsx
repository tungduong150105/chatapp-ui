import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';

import { useUser } from './UserContext';
import { getRealtimeUrl, type RealtimeMessageCreated } from '../lib/realtime';
import { conversationsQueryKey } from '../lib/queryKeys';
import { isValidUserId } from '../lib/userId';

type RealtimeContextValue = {
  connected: boolean;
};

const RealtimeContext = createContext<RealtimeContextValue>({ connected: false });

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { userId } = useUser();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const realtimeUrl = useMemo(() => getRealtimeUrl(), []);

  useEffect(() => {
    if (!realtimeUrl || !userId || !isValidUserId(userId)) {
      setConnected(false);
      return;
    }

    let cancelled = false;

    const socket: Socket = io(realtimeUrl, {
      path: '/events',
      auth: { userId },
      transports: ['websocket', 'polling'],
    });

    const onConnect = () => {
      if (cancelled) {
        socket.disconnect();
        return;
      }
      setConnected(true);
    };
    const onDisconnect = () => setConnected(false);

    const onMessageCreated = (payload: RealtimeMessageCreated) => {
      void queryClient.invalidateQueries({ queryKey: ['messages', payload.conversationId] });
      void queryClient.invalidateQueries({ queryKey: conversationsQueryKey(userId) });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('message.created', onMessageCreated);

    return () => {
      cancelled = true;
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('message.created', onMessageCreated);
      socket.disconnect();
      setConnected(false);
    };
  }, [realtimeUrl, userId, queryClient]);

  const value = useMemo(() => ({ connected }), [connected]);

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): RealtimeContextValue {
  return useContext(RealtimeContext);
}
