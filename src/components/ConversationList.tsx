import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';

import { useUser } from '../context/UserContext';
import { useRealtime } from '../context/RealtimeContext';
import { useUserProfile } from '../hooks/useUserProfile';
import { peerAvatarMeta } from '../lib/avatarMeta';
import { getPeerId } from '../lib/conversationDisplay';
import { getApiConfig, listConversations } from '../lib/api';
import { formatRelativeTime } from '../lib/formatTime';
import { conversationHasUnread, READ_ACK_EVENT } from '../lib/readAckStorage';
import { refetchIntervalWithBackgroundBackup } from '../lib/polling';
import { conversationsQueryKey } from '../lib/queryKeys';
import { isValidUserId } from '../lib/userId';
import type { Conversation } from '../lib/types';
import { IconPlus, IconSettings } from './ChatHeaderIcons';
import { UserAvatar } from './UserAvatar';

const headerIconBtn =
  'flex size-9 shrink-0 items-center justify-center rounded-full border border-neutral-200/90 bg-white text-[#007AFF] shadow-sm transition hover:bg-neutral-50 active:scale-[0.97] dark:border-neutral-600 dark:bg-neutral-800 dark:text-[#0A84FF] dark:hover:bg-neutral-700';

type ConversationListProps = {
  apiMissing: boolean;
  onOpenSettings: () => void;
  onNewChat: () => void;
};

export function ConversationList({ apiMissing, onOpenSettings, onNewChat }: ConversationListProps) {
  const { userId } = useUser();
  const { connected: realtimeConnected, pushSeq } = useRealtime();
  const [filter, setFilter] = useState('');
  const [readAckTick, setReadAckTick] = useState(0);

  useEffect(() => {
    const onAck = () => setReadAckTick((n) => n + 1);
    window.addEventListener(READ_ACK_EVENT, onAck);
    return () => window.removeEventListener(READ_ACK_EVENT, onAck);
  }, []);

  const api = getApiConfig();
  const ctx =
    api && userId && isValidUserId(userId)
      ? { baseUrl: api.baseUrl, internalToken: api.internalToken, userId }
      : null;

  const q = useQuery({
    queryKey: conversationsQueryKey(userId),
    queryFn: () => listConversations(ctx!),
    enabled: Boolean(ctx && !apiMissing),
    refetchInterval: () => refetchIntervalWithBackgroundBackup(realtimeConnected, 8000, 4000),
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: 'always',
  });

  const filtered = useMemo(() => {
    const rows = q.data ?? [];
    const sorted = [...rows].sort((a, b) => {
      const ta = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
      const tb = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
      return tb - ta;
    });
    const t = filter.trim().toLowerCase();
    if (!t) return sorted;
    return sorted.filter((c) => {
      const title = (c.title ?? '').toLowerCase();
      const prev = (c.lastMessagePreview ?? '').toLowerCase();
      return title.includes(t) || prev.includes(t);
    });
  }, [q.data, filter, pushSeq]);

  void readAckTick;
  const hasAnyUnread = Boolean(
    userId &&
      isValidUserId(userId) &&
      q.data?.some((c) => conversationHasUnread(userId, c)),
  );

  return (
    <div className="flex h-full min-h-0 w-full flex-col border-r border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 md:w-[19.5rem] md:min-w-[19.5rem]">
      <header className="flex shrink-0 items-center gap-1.5 border-b border-neutral-200 px-2 py-2 dark:border-neutral-800">
        <button type="button" onClick={onOpenSettings} className={headerIconBtn} aria-label="Settings">
          <IconSettings />
        </button>
        <h1
          className={[
            'min-w-0 flex-1 truncate text-center text-[1.05rem] md:text-left',
            hasAnyUnread
              ? 'font-bold text-[#007AFF] dark:text-[#0A84FF]'
              : 'font-semibold text-neutral-900 dark:text-white',
          ].join(' ')}
        >
          Messages
        </h1>
        <button
          type="button"
          onClick={onNewChat}
          className={headerIconBtn}
          aria-label="New conversation"
        >
          <IconPlus />
        </button>
      </header>

      <div className="shrink-0 border-b border-neutral-200 px-2 py-1.5 dark:border-neutral-800">
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Search"
          className="w-full rounded-lg border-0 bg-[#F2F2F7] px-3 py-2 text-[0.9rem] outline-none ring-0 placeholder:text-neutral-400 focus:ring-2 focus:ring-[#007AFF]/30 dark:bg-neutral-800 dark:text-white"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {apiMissing && (
          <p className="px-3 py-4 text-center text-sm text-amber-700 dark:text-amber-400">
            Set <code className="text-xs">VITE_CHAT_SERVICE_URL</code> and{' '}
            <code className="text-xs">VITE_INTERNAL_TOKEN</code> in <code className="text-xs">.env</code>.
          </p>
        )}
        {!apiMissing && (!userId || !isValidUserId(userId)) && (
          <p className="px-3 py-4 text-center text-sm text-neutral-600 dark:text-neutral-400">
            Tap the settings button and enter your user UUID (<code className="text-xs">x-user-id</code>).
          </p>
        )}
        {q.isError && (
          <p className="px-3 py-2 text-center text-sm text-red-600">{(q.error as Error).message}</p>
        )}
        {q.isLoading && ctx && <p className="px-3 py-4 text-center text-sm text-neutral-500">Loading…</p>}
        <ul className="m-0 list-none p-0">
          {filtered.map((c) => (
            <ConversationRow key={c.id} c={c} userId={userId} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function ConversationRow({ c, userId }: { c: Conversation; userId: string | null }) {
  const peerId = userId && isValidUserId(userId) ? getPeerId(c, userId) : null;
  const peerProfile = useUserProfile(peerId);
  const title = (() => {
    if (c.title?.trim()) {
      return c.title.trim();
    }
    if (peerId) {
      return peerProfile.data?.displayName ?? 'Message';
    }
    return 'Message';
  })();
  const sub = c.lastMessagePreview || 'No messages yet';
  const time = formatRelativeTime(c.lastMessageAt);
  const unread =
    Boolean(userId && isValidUserId(userId)) && conversationHasUnread(userId!, c);
  const { seed, initial } = peerAvatarMeta(c, userId);

  return (
    <li>
      <NavLink
        to={`/c/${c.id}`}
        aria-label={unread ? `${title}, unread messages` : title}
        className={({ isActive }) =>
          [
            'flex gap-3 border-b border-neutral-100 py-2.5 pl-2 pr-3 transition-colors dark:border-neutral-800',
            unread ? 'border-l-[3px] border-l-[#007AFF] dark:border-l-[#0A84FF]' : 'border-l-[3px] border-l-transparent',
            isActive
              ? 'bg-[#E5E5EA] dark:bg-neutral-800'
              : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/60',
          ].join(' ')
        }
      >
        <UserAvatar seed={seed} initial={initial} size="md" ariaLabel={title} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span
              className={[
                'min-w-0 truncate text-[0.95rem]',
                unread
                  ? 'font-semibold text-[#007AFF] dark:text-[#0A84FF]'
                  : 'font-medium text-neutral-900 dark:text-white',
              ].join(' ')}
            >
              {title}
            </span>
            <span
              className={[
                'shrink-0 text-[0.72rem]',
                unread ? 'font-medium text-[#007AFF] dark:text-[#0A84FF]' : 'text-neutral-400',
              ].join(' ')}
            >
              {time}
            </span>
          </div>
          <p
            className={[
              'm-0 min-w-0 truncate text-[0.82rem]',
              unread
                ? 'font-bold text-black dark:text-white'
                : 'font-normal text-neutral-500 dark:text-neutral-400',
            ].join(' ')}
          >
            {sub}
          </p>
        </div>
      </NavLink>
    </li>
  );
}
