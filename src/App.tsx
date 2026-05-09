import { Route, Routes } from 'react-router-dom';

import { AppShell } from './components/AppShell';
import { EmptyHome } from './components/EmptyHome';
import { ThreadPage } from './components/ThreadPage';

function App() {
  const apiMissing = !import.meta.env.VITE_CHAT_SERVICE_URL || !import.meta.env.VITE_INTERNAL_TOKEN;

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<EmptyHome />} />
        <Route path="c/:id" element={<ThreadPage apiMissing={apiMissing} />} />
      </Route>
    </Routes>
  );
}

export default App;
