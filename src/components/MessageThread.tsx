import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';

import { useUser } from '../context/UserContext';
import { initialFromUserId } from '../lib/avatarMeta';
import { getApiConfig, listMessages, markMessagesNotifyReceived, markMessagesRead, sendMessage } from '../lib/api';
import { readAckCreatedAtForSync, saveReadAck } from '../lib/readAckStorage';
import { isValidUserId } from '../lib/userId';
import type { Conversation } from '../lib/types';
import { Composer } from './Composer';
import { MessageBubble } from './MessageBubble';
import { UserAvatar } from './UserAvatar';

const messagesPollMs = 3000;

function pollIntervalWhileVisible(): number | false {
  if (typeof document === 'undefined') {
    return messagesPollMs;
  }
  return document.visibilityState === 'visible' ? messagesPollMs : false;
}

type ThreadProps = {
  apiMissing: boolean;
  conversation?: Conversation;
  conversationsQueryKey: readonly unknown[];
};

export function MessageThread({ apiMissing, conversation, conversationsQueryKey }: ThreadProps) {
  const { id: conversationId } = useParams<{ id: string }>();
  const { userId } = useUser();
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const api = useMemo(() => getApiConfig(), []);
  const ctx = useMemo(() => {
    if (!api || !userId || !isValidUserId(userId)) {
      return null;
    }
    return { baseUrl: api.baseUrl, internalToken: api.internalToken, userId };
  }, [api, userId]);

  const messagesQuery = useQuery({
    queryKey: ['messages', conversationId, userId],
    queryFn: () => listMessages(ctx!, conversationId!, { limit: 80 }),
    enabled: Boolean(ctx && conversationId && !apiMissing),
    refetchInterval: pollIntervalWhileVisible,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
  });

  const incomingIds = useMemo(() => {
    if (!messagesQuery.data?.length) {
      return [] as string[];
    }
    return messagesQuery.data.filter((m) => m.senderId !== userId).map((m) => m.id);
  }, [messagesQuery.data, userId]);

  const firstMessageId = messagesQuery.data?.[0]?.id;
  const firstMessageCreatedAt = messagesQuery.data?.[0]?.createdAt;
  const readAnchor = useMemo(() => {
    if (!firstMessageId || !firstMessageCreatedAt) {
      return null;
    }
    return { id: firstMessageId, createdAt: firstMessageCreatedAt };
  }, [firstMessageId, firstMessageCreatedAt]);

  const conversationLastAt = conversation?.lastMessageAt ?? null;

  const sendMut = useMutation({
    mutationFn: (body: string) => sendMessage(ctx!, conversationId!, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['messages', conversationId, userId] });
      void queryClient.invalidateQueries({ queryKey: conversationsQueryKey });
      setDraft('');
    },
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messagesQuery.data?.length, conversationId]);

  useEffect(() => {
    if (!ctx || !conversationId || incomingIds.length === 0) {
      return;
    }
    void markMessagesNotifyReceived(ctx, conversationId, incomingIds).catch(() => {});
  }, [ctx, conversationId, incomingIds]);

  useEffect(() => {
    if (!conversationId || !userId || apiMissing || !ctx) {
      return;
    }
    const flush = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ['messages', conversationId, userId] });
    };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('focus', flush);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('focus', flush);
    };
  }, [conversationId, userId, apiMissing, ctx, queryClient]);

  useEffect(() => {
    if (!ctx || !conversationId || !userId || !readAnchor) {
      return;
    }
    let cancelled = false;
    void markMessagesRead(ctx, conversationId, readAnchor.id)
      .then(() => {
        if (cancelled) {
          return;
        }
        saveReadAck(userId, conversationId, {
          messageId: readAnchor.id,
          createdAt: readAckCreatedAtForSync(readAnchor.createdAt, conversationLastAt),
        });
        void queryClient.invalidateQueries({ queryKey: ['conversations', userId] });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ctx, conversationId, userId, readAnchor, conversationLastAt, queryClient]);

  if (!conversationId) {
    return null;
  }

  if (apiMissing || !ctx) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#F2F2F7] p-6 text-center text-neutral-600 dark:bg-neutral-950 dark:text-neutral-300">
        Fix API configuration and set your user id in settings.
      </div>
    );
  }

  if (!userId || !isValidUserId(userId)) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#F2F2F7] p-6 text-center text-neutral-600 dark:bg-neutral-950 dark:text-neutral-300">
        Open settings and enter a valid UUID for <code className="text-sm">x-user-id</code>.
      </div>
    );
  }

  const groupChat = (conversation?.participantIds.length ?? 0) > 2;
  const raw = messagesQuery.data ?? [];
  const messages = [...raw].reverse();

  let lastOutboundIdx = -1;
  messages.forEach((m, i) => {
    if (m.senderId === userId) {
      lastOutboundIdx = i;
    }
  });

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#F2F2F7] dark:bg-neutral-950">
      <header className="flex shrink-0 items-center gap-2 border-b border-neutral-200/80 bg-white/80 px-2 py-2 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/80">
        <NavLink
          to="/"
          className="inline-flex shrink-0 rounded-lg px-2 py-1.5 text-sm text-[#007AFF] md:hidden"
        >
          ‹ Messages
        </NavLink>
        {conversation && conversation.participantIds.length > 0 && (
          <div className="hidden shrink-0 items-center md:flex">
            <div className="flex -space-x-1.5">
              {conversation.participantIds.slice(0, 4).map((pid, i) => (
                <UserAvatar
                  key={pid}
                  seed={pid}
                  initial={initialFromUserId(pid)}
                  size="xs"
                  className={
                    [
                      'relative z-40 ring-2 ring-[#F2F2F7] dark:ring-neutral-950',
                      'relative z-30 ring-2 ring-[#F2F2F7] dark:ring-neutral-950',
                      'relative z-20 ring-2 ring-[#F2F2F7] dark:ring-neutral-950',
                      'relative z-10 ring-2 ring-[#F2F2F7] dark:ring-neutral-950',
                    ][i] ?? 'relative z-10 ring-2 ring-[#F2F2F7] dark:ring-neutral-950'
                  }
                  ariaLabel={`Participant ${pid.slice(0, 8)}`}
                />
              ))}
            </div>
            {conversation.participantIds.length > 4 ? (
              <span className="ml-2 text-xs font-medium text-neutral-500">
                +{conversation.participantIds.length - 4}
              </span>
            ) : null}
          </div>
        )}
        <div className="min-w-0 flex-1 truncate px-1 text-center text-[1.05rem] font-semibold tracking-tight md:text-left">
          {conversation?.title?.trim() || 'iMessage'}
        </div>
        <span className="hidden w-0 md:block" aria-hidden />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {messagesQuery.isError && (
          <p className="text-center text-sm text-red-600">{(messagesQuery.error as Error).message}</p>
        )}
        {messagesQuery.isLoading && (
          <p className="text-center text-sm text-neutral-500">Loading…</p>
        )}
        <div className="flex flex-col">
          {messages.map((m, i) => (
            <MessageBubble
              key={m.id}
              message={m}
              isOutbound={m.senderId === userId}
              showSender={groupChat}
              viewerUserId={userId}
              showReceiptIcon={m.senderId === userId && i === lastOutboundIdx}
            />
          ))}
        </div>
        <div ref={bottomRef} />
      </div>

      <Composer
        value={draft}
        onChange={setDraft}
        disabled={sendMut.isPending}
        onSend={() => {
          const t = draft.trim();
          if (!t) return;
          sendMut.mutate(t);
        }}
      />
      {sendMut.isError && (
        <p className="bg-red-50 px-3 py-1 text-center text-xs text-red-700 dark:bg-red-950 dark:text-red-200">
          {(sendMut.error as Error).message}
        </p>
      )}
    </div>
  );
}
