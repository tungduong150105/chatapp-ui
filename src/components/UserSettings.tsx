import { useUser } from '../context/UserContext';
import { initialFromUserId } from '../lib/avatarMeta';
import { getApiConfig } from '../lib/api';
import { isValidUserId } from '../lib/userId';
import { UserAvatar } from './UserAvatar';

type UserSettingsProps = {
  open: boolean;
  onClose: () => void;
};

export function UserSettings({ open, onClose }: UserSettingsProps) {
  const { userId, setUserId } = useUser();
  const api = getApiConfig();

  if (!open) {
    return null;
  }

  const baseUrl = import.meta.env.VITE_CHAT_SERVICE_URL || '(missing)';
  const tokenPresent = Boolean(import.meta.env.VITE_INTERNAL_TOKEN);
  const tokenHint = tokenPresent ? '•••••••• (set in .env)' : '(missing VITE_INTERNAL_TOKEN)';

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
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start gap-3">
          {userId && isValidUserId(userId) ? (
            <UserAvatar
              seed={userId}
              initial={initialFromUserId(userId)}
              size="md"
              ariaLabel="Your profile"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-dashed border-neutral-300 text-xs text-neutral-400 dark:border-neutral-600">
              —
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2 id="settings-title" className="mt-0 mb-1 text-lg font-semibold">
              Settings
            </h2>
            <p className="mb-2 text-xs text-neutral-500">
              Dev only: this sends <code className="text-xs">x-internal-token</code> and your{' '}
              <code className="text-xs">x-user-id</code> to chat-service. Do not expose the internal token
              on a public site.
            </p>
          </div>
        </div>
        <p className="mb-2 text-xs text-neutral-700 dark:text-neutral-300">
          When you change this UUID, the app removes the{' '}
          <strong>previous</strong> user&apos;s presence on the server so one-tab testing works: the other
          participant won&apos;t stay &quot;online&quot; from an old session.
        </p>
        <label className="mb-3 block text-sm text-neutral-700 dark:text-neutral-300">
          Your user id (UUID)
          <input
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="00000000-0000-0000-0000-000000000000"
            className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 font-mono text-sm dark:border-neutral-600 dark:bg-neutral-800 dark:text-white"
          />
        </label>
        {userId && !isValidUserId(userId) && (
          <p className="mb-2 text-sm text-amber-700 dark:text-amber-400">Enter a valid UUID format.</p>
        )}
        <dl className="mb-4 space-y-2 text-sm">
          <div>
            <dt className="text-neutral-500">Chat service URL</dt>
            <dd className="break-all font-mono text-xs text-neutral-800 dark:text-neutral-200">
              {baseUrl}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Internal token</dt>
            <dd className="font-mono text-xs text-neutral-800 dark:text-neutral-200">{tokenHint}</dd>
          </div>
        </dl>
        {!api && (
          <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
            Copy <code className="text-xs">.env.example</code> to <code className="text-xs">.env</code> and set
            variables, then restart <code className="text-xs">npm run dev</code>.
          </p>
        )}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#007AFF] px-5 py-2 text-sm font-medium text-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
