import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } from 'react';
import { NavLink, useParams } from 'react-router-dom';

import { useUser } from '../context/UserContext';
import { useRealtime } from '../context/RealtimeContext';
import { initialFromUserId } from '../lib/avatarMeta';
import { getApiConfig, listMessages, markMessagesRead, sendMessage } from '../lib/api';
import { readAckCreatedAtForSync, saveReadAck } from '../lib/readAckStorage';
import { isValidUserId } from '../lib/userId';
import type { Conversation } from '../lib/types';
import { Composer } from './Composer';
import { ActivitySpinner } from './ActivitySpinner';
import { useUserProfile } from '../hooks/useUserProfile';
import { getPeerId, isDirectConversation } from '../lib/conversationDisplay';
import { MessageBubble } from './MessageBubble';
import { UserAvatar } from './UserAvatar';
import { getMultimediaConfig, uploadMedia } from '../lib/media';
import { expandMessagesToRows, lastRowIndexByMessageId } from '../lib/messageRows';
import { preloadThreadImages, waitForPaint } from '../lib/threadBootstrap';
import type { MessageAttachment } from '../lib/types';
import { refetchIntervalWithBackgroundBackup } from '../lib/polling';

const messagesPollVisibleMs = 3000;
const messagesPollHiddenMs = 4000;
const threadBootstrapMinMs = 220;
const threadMediaPreloadMs = 1200;

type ThreadProps = {
  apiMissing: boolean;
  conversation?: Conversation;
  conversationsQueryKey: readonly unknown[];
  pendingPeer?: { id: string; displayName: string; email: string };
  isOpening?: boolean;
  openError?: string | null;
  onOpenErrorDismiss?: () => void;
};

export function MessageThread({
  apiMissing,
  conversation,
  conversationsQueryKey,
  pendingPeer,
  isOpening = false,
  openError,
  onOpenErrorDismiss,
}: ThreadProps) {
  const { id: conversationId } = useParams<{ id: string }>();
  const { userId } = useUser();
  const { connected: realtimeConnected, pushSeq } = useRealtime();
  const peerId = conversation && userId ? getPeerId(conversation, userId) : pendingPeer?.id ?? null;
  const peerProfile = useUserProfile(peerId);
  const headerTitle = (() => {
    if (pendingPeer) {
      return pendingPeer.displayName;
    }
    if (conversation?.title?.trim()) {
      return conversation.title.trim();
    }
    if (conversation && userId && isDirectConversation(conversation)) {
      return peerProfile.data?.displayName ?? 'Message';
    }
    return 'Message';
  })();
  const [draft, setDraft] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<MessageAttachment | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [threadReady, setThreadReady] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  /** Last message id we sent a read receipt for in this thread session. */
  const readAckUpToRef = useRef<string | null>(null);
  const queryClient = useQueryClient();

  const isNearLatest = () => {
    const el = scrollRef.current;
    if (!el) {
      return true;
    }
    return el.scrollTop < 96;
  };

  const scrollToLatest = (behavior: ScrollBehavior = 'auto') => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    if (behavior === 'auto') {
      el.scrollTop = 0;
      return;
    }
    el.scrollTo({ top: 0, behavior });
  };

  const api = useMemo(() => getApiConfig(), []);
  const mediaApi = useMemo(() => getMultimediaConfig(), []);
  const ctx = useMemo(() => {
    if (!api || !userId || !isValidUserId(userId)) {
      return null;
    }
    return { baseUrl: api.baseUrl, internalToken: api.internalToken, userId };
  }, [api, userId]);

  const messagesQuery = useQuery({
    queryKey: ['messages', conversationId, userId],
    queryFn: () => listMessages(ctx!, conversationId!, { limit: 80 }),
    enabled: Boolean(ctx && conversationId && conversationId !== '_open' && !apiMissing && !isOpening),
    refetchInterval: () =>
      refetchIntervalWithBackgroundBackup(realtimeConnected, messagesPollVisibleMs, messagesPollHiddenMs),
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
  });


  const firstMessageId = messagesQuery.data?.[0]?.id;
  const firstMessageCreatedAt = messagesQuery.data?.[0]?.createdAt;
  const readAnchor = useMemo(() => {
    if (!firstMessageId || !firstMessageCreatedAt) {
      return null;
    }
    return { id: firstMessageId, createdAt: firstMessageCreatedAt };
  }, [firstMessageId, firstMessageCreatedAt]);

  const conversationLastAt = conversation?.lastMessageAt ?? null;

  const flushReadAck = useCallback(() => {
    if (!ctx || !conversationId || !userId || !readAnchor || !threadReady) {
      return;
    }
    if (document.visibilityState !== 'visible') {
      return;
    }
    if (readAckUpToRef.current === readAnchor.id) {
      return;
    }
    const isOpeningThread = readAckUpToRef.current === null;
    if (!isOpeningThread && !nearBottomRef.current) {
      return;
    }
    void markMessagesRead(ctx, conversationId, readAnchor.id)
      .then(() => {
        readAckUpToRef.current = readAnchor.id;
        saveReadAck(userId, conversationId, {
          messageId: readAnchor.id,
          createdAt: readAckCreatedAtForSync(readAnchor.createdAt, conversationLastAt),
        });
        void queryClient.invalidateQueries({ queryKey: ['conversations', userId] });
      })
      .catch(() => {});
  }, [ctx, conversationId, userId, readAnchor, conversationLastAt, queryClient, threadReady]);

  const updateScrollDownVisible = useCallback(() => {
    const nearLatest = isNearLatest();
    const wasNearBottom = nearBottomRef.current;
    nearBottomRef.current = nearLatest;
    setShowScrollDown(!nearLatest);
    if (!wasNearBottom && nearLatest) {
      flushReadAck();
    }
  }, [flushReadAck]);

  const { threadRows, rowIndexByMessageId, lastOutboundMessageId, lastThreadRowKey } = useMemo(() => {
    const raw = messagesQuery.data ?? [];
    const messages = [...raw].reverse();
    const rows = expandMessagesToRows(messages);
    return {
      threadRows: rows,
      rowIndexByMessageId: lastRowIndexByMessageId(rows),
      lastOutboundMessageId: [...messages].reverse().find((m) => m.senderId === userId)?.id,
      lastThreadRowKey: rows.at(-1)?.rowKey ?? '',
    };
  }, [messagesQuery.data, userId, pushSeq]);

  const groupChat = (conversation?.participantIds.length ?? 0) > 2;
  const displayRows = useMemo(() => [...threadRows].reverse(), [threadRows]);

  const sendMut = useMutation({
    mutationFn: async (input: { body: string; attachment?: MessageAttachment | null }) => {
      if (input.attachment) {
        await sendMessage(ctx!, conversationId!, {
          body: '',
          attachments: [input.attachment],
        });
      }
      const text = input.body.trim();
      if (text) {
        await sendMessage(ctx!, conversationId!, { body: text });
      }
    },
    onSuccess: () => {
      nearBottomRef.current = true;
      setShowScrollDown(false);
      void queryClient.invalidateQueries({ queryKey: ['messages', conversationId, userId] });
      void queryClient.invalidateQueries({ queryKey: conversationsQueryKey });
      setDraft('');
      setPendingAttachment(null);
      setUploadError(null);
      requestAnimationFrame(() => scrollToLatest('smooth'));
    },
  });

  const handlePickFile = (file: File) => {
    if (!ctx || !conversationId || !mediaApi) {
      setUploadError('Multimedia service is not configured (VITE_MULTIMEDIA_SERVICE_URL).');
      return;
    }
    setUploadError(null);
    setUploading(true);
    void uploadMedia(
      { baseUrl: mediaApi.baseUrl, internalToken: mediaApi.internalToken, userId: ctx.userId },
      conversationId,
      file,
    )
      .then((meta) => {
        setPendingAttachment({
          mediaId: meta.id,
          mimeType: meta.mimeType,
          filename: meta.originalFilename,
        });
      })
      .catch((err: unknown) => {
        setUploadError(err instanceof Error ? err.message : 'Upload failed');
        setPendingAttachment(null);
      })
      .finally(() => setUploading(false));
  };

  useEffect(() => {
    setThreadReady(false);
    nearBottomRef.current = true;
    readAckUpToRef.current = null;
    setShowScrollDown(false);
    setDraft('');
    setPendingAttachment(null);
    setUploadError(null);
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId || !ctx || threadReady) {
      return;
    }

    if (messagesQuery.isError) {
      void (async () => {
        await waitForPaint();
        setThreadReady(true);
      })();
      return;
    }

    if (messagesQuery.isLoading && !messagesQuery.data) {
      return;
    }
    if (!messagesQuery.isFetched) {
      return;
    }

    let cancelled = false;

    void (async () => {
      await new Promise<void>((resolve) => window.setTimeout(resolve, threadBootstrapMinMs));
      if (cancelled) {
        return;
      }

      if (mediaApi) {
        await preloadThreadImages(
          threadRows,
          { ...ctx, baseUrl: mediaApi.baseUrl },
          threadMediaPreloadMs,
        );
      }

      if (cancelled) {
        return;
      }

      await waitForPaint();
      if (cancelled) {
        return;
      }

      setThreadReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [
    conversationId,
    ctx,
    mediaApi,
    threadReady,
    messagesQuery.isLoading,
    messagesQuery.isFetched,
    messagesQuery.isError,
    messagesQuery.data,
    messagesQuery.dataUpdatedAt,
    threadRows,
  ]);

  useLayoutEffect(() => {
    if (!threadReady || !conversationId) {
      return;
    }
    nearBottomRef.current = true;
    setShowScrollDown(false);
    scrollToLatest('auto');
  }, [threadReady, conversationId, lastThreadRowKey]);

  useEffect(() => {
    if (!threadReady) {
      return;
    }

    const content = scrollRef.current;
    if (!content) {
      return;
    }

    const observer = new ResizeObserver(() => {
      if (!nearBottomRef.current) {
        return;
      }
      window.requestAnimationFrame(() => {
        if (nearBottomRef.current) {
          scrollToLatest('auto');
          updateScrollDownVisible();
        }
      });
    });
    observer.observe(content);

    return () => observer.disconnect();
  }, [threadReady, conversationId, threadRows.length]);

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
    flushReadAck();
  }, [flushReadAck]);

  useEffect(() => {
    if (!threadReady) {
      return;
    }
    const onVisible = () => flushReadAck();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [flushReadAck, threadReady]);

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

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#F2F2F7] dark:bg-neutral-950">
      <header className="flex shrink-0 items-center gap-2 border-b border-neutral-200/80 bg-white/80 px-2 py-2 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/80">
        <NavLink
          to="/"
          className="inline-flex shrink-0 rounded-lg px-2 py-1.5 text-sm text-[#007AFF] md:hidden"
        >
          ‹ Messages
        </NavLink>
        {pendingPeer && (
          <div className="hidden shrink-0 md:flex">
            <UserAvatar
              seed={pendingPeer.id}
              initial={initialFromUserId(pendingPeer.id)}
              size="xs"
              ariaLabel={pendingPeer.displayName}
            />
          </div>
        )}
        {conversation && conversation.participantIds.length > 0 && !pendingPeer && (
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
          {headerTitle}
        </div>
        <span className="hidden w-0 md:block" aria-hidden />
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col">
        {!threadReady && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#F2F2F7] dark:bg-neutral-950">
            <ActivitySpinner />
          </div>
        )}

        {threadReady && (
          <>
            <div
              key={conversationId}
              ref={scrollRef}
              onScroll={updateScrollDownVisible}
              className="animate-thread-reveal flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain px-3 py-3"
            >
              {messagesQuery.isError && (
                <p className="text-center text-sm text-red-600">
                  {(messagesQuery.error as Error).message}
                </p>
              )}
              {displayRows.map((row) => {
                const rowIndex = threadRows.findIndex((r) => r.rowKey === row.rowKey);
                return (
                  <MessageBubble
                    key={row.rowKey}
                    message={row.message}
                    variant={row.kind}
                    attachment={row.kind === 'media' ? row.attachment : undefined}
                    isOutbound={row.message.senderId === userId}
                    showSender={groupChat}
                    viewerUserId={userId}
                    showReceiptIcon={
                      row.message.senderId === userId &&
                      row.message.id === lastOutboundMessageId &&
                      rowIndexByMessageId.get(row.message.id) === rowIndex
                    }
                    mediaCtx={mediaApi && ctx ? { ...ctx, baseUrl: mediaApi.baseUrl } : null}
                  />
                );
              })}
            </div>
            {showScrollDown && (
              <button
                type="button"
                onClick={() => {
                  nearBottomRef.current = true;
                  setShowScrollDown(false);
                  scrollToLatest('smooth');
                }}
                className="absolute bottom-4 left-1/2 z-10 inline-flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full bg-white text-lg text-[#007AFF] shadow-md ring-1 ring-black/10 dark:bg-neutral-800 dark:ring-white/10"
                aria-label="Scroll to latest messages"
              >
                ↓
              </button>
            )}
          </>
        )}
      </div>

      {openError && (
        <div className="shrink-0 border-t border-red-200 bg-red-50 px-3 py-2 text-center text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {openError}
          {onOpenErrorDismiss && (
            <button type="button" onClick={onOpenErrorDismiss} className="ml-2 underline">
              Back
            </button>
          )}
        </div>
      )}

      <Composer
        value={draft}
        onChange={setDraft}
        disabled={sendMut.isPending || isOpening}
        uploading={uploading}
        mediaDisabled={!mediaApi}
        pendingAttachment={pendingAttachment}
        onClearAttachment={() => {
          setPendingAttachment(null);
          setUploadError(null);
        }}
        onPickFile={handlePickFile}
        onSend={() => {
          const t = draft.trim();
          if (!t && !pendingAttachment) {
            return;
          }
          sendMut.mutate({
            body: t,
            attachment: pendingAttachment,
          });
        }}
      />
      {uploadError && (
        <p className="bg-amber-50 px-3 py-1 text-center text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          {uploadError}
        </p>
      )}
      {sendMut.isError && (
        <p className="bg-red-50 px-3 py-1 text-center text-xs text-red-700 dark:bg-red-950 dark:text-red-200">
          {(sendMut.error as Error).message}
        </p>
      )}
    </div>
  );
}
