/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CHAT_SERVICE_URL: string;
  readonly VITE_INTERNAL_TOKEN: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
