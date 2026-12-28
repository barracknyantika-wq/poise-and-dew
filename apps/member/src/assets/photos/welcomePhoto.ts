import welcomeFlower from './welcome-flower-1080.webp';

/**
 * The welcome hero photo (a pink camellia, see docs/design/CREDITS.md).
 * 1080 x 1350 WebP for the screen, plus a 24 px blurred copy inlined so
 * something soft shows before the real photo has loaded.
 */
export const WELCOME_PHOTO = {
  src: welcomeFlower,
  placeholder:
    'data:image/webp;base64,UklGRpAAAABXRUJQVlA4IIQAAAAQBQCdASoYAB4APu1mq04ppaQiMAgBMB2JbAC06BgudH24lOU8bWjvDjb8+Tj45mkAAP7w31+kxQhTtAQ9KVzN1PdlFDxOfepnaLv33T17wLShNin8LmqLjRZkwptaqMqGH6NCN1n/HGvHKLAtpAqMU4SBiqEdsNutkOLDMfjooXH8MAA=',
  width: 1080,
  height: 1350,
} as const;
