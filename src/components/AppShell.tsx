import { useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';

import { useUser } from '../context/UserContext';
import { deletePresence, getApiConfig, postPresence } from '../lib/api';
import { isValidUserId } from '../lib/userId';
import { ConversationList } from './ConversationList';
import { NewConversationModal } from './NewConversationModal';
import { UserSettings } from './UserSettings';

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { userId } = useUser();
  const isThread = /^\/c\//.test(location.pathname);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);

  const api = useMemo(() => getApiConfig(), []);
  const apiMissing = api === null;

  const presenceUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (!api) {
      return;
    }

    const prev = presenceUserRef.current;

    if (!userId || !isValidUserId(userId)) {
      presenceUserRef.current = null;
      if (prev && isValidUserId(prev)) {
        void deletePresence({
          baseUrl: api.baseUrl,
          internalToken: api.internalToken,
          userId: prev,
        }).catch(() => {});
      }
      return;
    }

    if (prev && prev !== userId && isValidUserId(prev)) {
      void deletePresence({
        baseUrl: api.baseUrl,
        internalToken: api.internalToken,
        userId: prev,
      }).catch(() => {});
    }
    presenceUserRef.current = userId;
  }, [api, userId]);

  useEffect(() => {
    if (!api || !userId || !isValidUserId(userId)) {
      return;
    }
    const ctx = { baseUrl: api.baseUrl, internalToken: api.internalToken, userId };
    const run = () => void postPresence(ctx).catch(() => {});
    run();
    const id = window.setInterval(run, 25_000);
    return () => window.clearInterval(id);
  }, [api, userId]);

  return (
    <div className="flex h-full w-full overflow-hidden bg-white dark:bg-neutral-900">
      <aside
        className={
          isThread
            ? 'hidden h-full min-h-0 md:flex md:min-w-[19.5rem] md:max-w-[19.5rem]'
            : 'flex h-full min-h-0 w-full md:w-[19.5rem] md:min-w-[19.5rem] md:max-w-[19.5rem]'
        }
      >
        <ConversationList
          apiMissing={apiMissing}
          onOpenSettings={() => setSettingsOpen(true)}
          onNewChat={() => setNewOpen(true)}
        />
      </aside>

      <main
        className={
          isThread
            ? 'flex h-full min-h-0 min-w-0 flex-1 flex-col'
            : 'hidden h-full min-h-0 min-w-0 flex-1 flex-col md:flex'
        }
      >
        <Outlet />
      </main>

      <UserSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <NewConversationModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={(id) => navigate(`/c/${id}`)}
      />
    </div>
  );
}
