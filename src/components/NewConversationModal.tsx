import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useUser } from '../context/UserContext';
import { createConversation, getApiConfig } from '../lib/api';
import { conversationsQueryKey } from '../lib/queryKeys';
import { isValidUserId } from '../lib/userId';

type NewConversationModalProps = {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
};

export function NewConversationModal({ open, onClose, onCreated }: NewConversationModalProps) {
  const { userId } = useUser();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [participantsRaw, setParticipantsRaw] = useState('');
  const [error, setError] = useState<string | null>(null);

  const api = getApiConfig();
  const ctx =
    api && userId && isValidUserId(userId)
      ? { baseUrl: api.baseUrl, internalToken: api.internalToken, userId }
      : null;

  const mut = useMutation({
    mutationFn: async () => {
      if (!ctx) throw new Error('Not configured');
      const ids = participantsRaw
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((id) => isValidUserId(id));

      if (ids.length < 1) {
        throw new Error('Add at least one other participant UUID.');
      }

      const uniq = Array.from(new Set(ids));
      if (uniq.includes(userId.trim())) {
        throw new Error('Do not include your own user id; the API adds you automatically.');
      }

      return createConversation(ctx, {
        title: title.trim() || undefined,
        participantIds: uniq,
      });
    },
    onSuccess: (conv) => {
      void queryClient.invalidateQueries({ queryKey: conversationsQueryKey(userId) });
      setTitle('');
      setParticipantsRaw('');
      setError(null);
      onClose();
      onCreated(conv.id);
    },
    onError: (e: Error) => {
      setError(e.message);
    },
  });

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
        className="w-full max-w-md rounded-t-2xl bg-white p-4 shadow-xl dark:bg-neutral-900 sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-chat-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="new-chat-title" className="mt-0 mb-3 text-lg font-semibold">
          New message
        </h2>
        <label className="mb-2 block text-sm text-neutral-600 dark:text-neutral-400">
          Title (optional)
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 dark:border-neutral-600 dark:bg-neutral-800 dark:text-white"
          />
        </label>
        <label className="mb-3 block text-sm text-neutral-600 dark:text-neutral-400">
          Other participant UUIDs (comma or space separated)
          <textarea
            value={participantsRaw}
            onChange={(e) => setParticipantsRaw(e.target.value)}
            rows={3}
            className="mt-1 w-full resize-y rounded-xl border border-neutral-300 px-3 py-2 font-mono text-sm dark:border-neutral-600 dark:bg-neutral-800 dark:text-white"
          />
        </label>
        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2 text-sm text-[#007AFF]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={mut.isPending || !ctx}
            onClick={() => {
              setError(null);
              mut.mutate();
            }}
            className="rounded-full bg-[#007AFF] px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            Create
          </button>
        </div>
      </div>
    </div>
  );
}
