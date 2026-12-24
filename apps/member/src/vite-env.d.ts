/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Set only for the screenshot build (scripts/capture.mjs); enables ?screen=, ?now= and ?ticks=. */
  readonly VITE_CAPTURE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** apps/member/package.json version, injected at build time (shown in the Me footer). */
declare const __APP_VERSION__: string;
