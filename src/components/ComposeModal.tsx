import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useUser } from '../context/UserContext';
import { createConversation, getApiConfig } from '../lib/api';
import { conversationsQueryKey } from '../lib/queryKeys';
import type { UserProfile } from '../lib/types';
import { getUserServiceConfig, searchUsers } from '../lib/userApi';
import { isValidUserId } from '../lib/userId';
import { initialFromUserId } from '../lib/avatarMeta';
import { UserAvatar } from './UserAvatar';

type ComposeMode = 'message' | 'group';

type ComposeModalProps = {
  open: boolean;
  onClose: () => void;
};

export function ComposeModal({ open, onClose }: ComposeModalProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { userId } = useUser();
  const [mode, setMode] = useState<ComposeMode>('message');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selected, setSelected] = useState<UserProfile[]>([]);
  const [groupTitle, setGroupTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const api = getApiConfig();
  const userSvc = getUserServiceConfig();
  const ctx =
    api && userId && isValidUserId(userId)
      ? { baseUrl: api.baseUrl, internalToken: api.internalToken, userId }
      : null;

  useEffect(() => {
    if (!open) {
      return;
    }
    const t = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(t);
  }, [query, open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setDebouncedQuery('');
      setSelected([]);
      setGroupTitle('');
      setMode('message');
      setError(null);
    }
  }, [open]);

  const searchQ = useQuery({
    queryKey: ['user-search', debouncedQuery, userId],
    queryFn: () =>
      searchUsers(userSvc!, {
        query: debouncedQuery,
        limit: 10,
        exclude: userId ? [userId] : [],
      }),
    enabled: Boolean(open && userSvc && debouncedQuery.length >= 3),
  });

  const openDm = useMutation({
    mutationFn: async (peer: UserProfile) => {
      if (!ctx) {
        throw new Error('Not configured');
      }
      navigate(`/c/_open`, { state: { pendingPeer: peer } });
      onClose();
    },
  });

  const createGroup = useMutation({
    mutationFn: async () => {
      if (!ctx) {
        throw new Error('Not configured');
      }
      const participantIds = selected.map((u) => u.id);
      if (participantIds.length < 2) {
        throw new Error('Select at least two people for a group.');
      }
      const title = groupTitle.trim();
      if (!title) {
        throw new Error('Enter a group name.');
      }
      return createConversation(ctx, {
        type: 'group',
        title,
        participantIds,
      });
    },
    onSuccess: (conv) => {
      void queryClient.invalidateQueries({ queryKey: conversationsQueryKey(userId) });
      onClose();
      navigate(`/c/${conv.id}`);
    },
    onError: (e: Error) => setError(e.message),
  });

  const toggleSelected = (user: UserProfile) => {
    setSelected((prev) => {
      const exists = prev.some((u) => u.id === user.id);
      if (exists) {
        return prev.filter((u) => u.id !== user.id);
      }
      return [...prev, user];
    });
  };

  const missingConfig = !ctx || !userSvc;

  const canCreateGroup = selected.length >= 2 && groupTitle.trim().length > 0;

  const selectedIds = useMemo(() => new Set(selected.map((u) => u.id)), [selected]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 sm:items-center sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-2xl bg-white shadow-xl dark:bg-neutral-900 sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="compose-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 border-b border-neutral-200 p-4 dark:border-neutral-800">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 id="compose-title" className="m-0 text-lg font-semibold">
              {mode === 'message' ? 'New message' : 'New group'}
            </h2>
            <button type="button" onClick={onClose} className="text-sm text-[#007AFF]">
              Cancel
            </button>
          </div>
          <div className="mb-3 flex gap-2">
            <button
              type="button"
              onClick={() => setMode('message')}
              className={[
                'rounded-full px-3 py-1 text-sm',
                mode === 'message'
                  ? 'bg-[#007AFF] text-white'
                  : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300',
              ].join(' ')}
            >
              Message
            </button>
            <button
              type="button"
              onClick={() => setMode('group')}
              className={[
                'rounded-full px-3 py-1 text-sm',
                mode === 'group'
                  ? 'bg-[#007AFF] text-white'
                  : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300',
              ].join(' ')}
            >
              Group
            </button>
          </div>
          <label className="block text-sm text-neutral-600 dark:text-neutral-400">
            To:
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search people by name or email"
              autoFocus
              className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 dark:border-neutral-600 dark:bg-neutral-800 dark:text-white"
            />
          </label>
          {mode === 'group' && selected.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selected.map((user) => (
                <span
                  key={user.id}
                  className="inline-flex items-center gap-1 rounded-full bg-[#E8F2FF] px-2 py-1 text-xs text-[#007AFF] dark:bg-neutral-800 dark:text-[#0A84FF]"
                >
                  {user.displayName}
                  <button
                    type="button"
                    aria-label={`Remove ${user.displayName}`}
                    onClick={() => toggleSelected(user)}
                    className="font-bold leading-none"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          {mode === 'group' && (
            <label className="mt-3 block text-sm text-neutral-600 dark:text-neutral-400">
              Group name
              <input
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
                placeholder="Team chat"
                className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 dark:border-neutral-600 dark:bg-neutral-800 dark:text-white"
              />
            </label>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {missingConfig && (
            <p className="px-2 py-3 text-center text-sm text-amber-700 dark:text-amber-400">
              Set chat and user service URLs in <code className="text-xs">.env</code>.
            </p>
          )}
          {!missingConfig && debouncedQuery.length > 0 && debouncedQuery.length < 3 && (
            <p className="px-2 py-3 text-center text-sm text-neutral-500">Type at least 3 characters</p>
          )}
          {searchQ.isLoading && debouncedQuery.length >= 3 && (
            <p className="px-2 py-3 text-center text-sm text-neutral-500">Searching…</p>
          )}
          {searchQ.isError && (
            <p className="px-2 py-3 text-center text-sm text-red-600">{(searchQ.error as Error).message}</p>
          )}
          <ul className="m-0 list-none p-0">
            {(searchQ.data ?? []).map((user) => (
              <li key={user.id}>
                <button
                  type="button"
                  disabled={openDm.isPending || createGroup.isPending}
                  onClick={() => {
                    setError(null);
                    if (mode === 'message') {
                      openDm.mutate(user);
                      return;
                    }
                    toggleSelected(user);
                  }}
                  className={[
                    'flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-neutral-50 dark:hover:bg-neutral-800',
                    mode === 'group' && selectedIds.has(user.id) ? 'bg-[#E8F2FF]/60 dark:bg-neutral-800' : '',
                  ].join(' ')}
                >
                  <UserAvatar seed={user.id} initial={initialFromUserId(user.id)} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-neutral-900 dark:text-white">
                      {user.displayName}
                    </div>
                    <div className="truncate text-xs text-neutral-500">{user.email}</div>
                  </div>
                  {mode === 'group' && selectedIds.has(user.id) && (
                    <span className="text-xs font-semibold text-[#007AFF]">Selected</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {searchQ.isSuccess && debouncedQuery.length >= 3 && (searchQ.data?.length ?? 0) === 0 && (
            <p className="px-2 py-3 text-center text-sm text-neutral-500">No people found</p>
          )}
        </div>

        {mode === 'group' && (
          <div className="shrink-0 border-t border-neutral-200 p-4 dark:border-neutral-800">
            {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
            <button
              type="button"
              disabled={!canCreateGroup || createGroup.isPending}
              onClick={() => createGroup.mutate()}
              className="w-full rounded-full bg-[#007AFF] py-2.5 text-sm font-medium text-white disabled:opacity-40"
            >
              {createGroup.isPending ? 'Creating…' : 'Create group'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
