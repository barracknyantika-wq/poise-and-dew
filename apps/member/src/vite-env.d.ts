/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Set only for the screenshot build (scripts/capture.mjs); enables ?screen=, ?now= and ?ticks=. */
  readonly VITE_CAPTURE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
