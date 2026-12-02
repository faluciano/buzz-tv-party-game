/// <reference types="vite/client" />

// Type declarations for missing types in dependencies
declare type Timer = ReturnType<typeof setTimeout>;

interface ImportMetaEnv {
  readonly VITE_RELAY_URL?: string;
  /** TV WebSocket URL for dev mode (controller served by Vite, game on the TV). */
  readonly VITE_HOST_WS_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
