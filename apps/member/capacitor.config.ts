import type { CapacitorConfig } from '@capacitor/cli';
import type { KeyboardResize } from '@capacitor/keyboard';

const config: CapacitorConfig = {
  appId: 'ke.co.poiseanddew.app',
  appName: 'Poise and Dew',
  webDir: 'dist',
  backgroundColor: '#FBF1EE',
  android: {
    backgroundColor: '#FBF1EE',
  },
  plugins: {
    // The keyboard shrinks the page so the sign in sheet and its button sit above it.
    // `resize` applies on iOS; on Android `resizeOnFullScreen` makes the WebView resize even
    // edge-to-edge (Android 15+), on top of adjustResize in the manifest.
    Keyboard: {
      resize: 'body' as KeyboardResize,
      resizeOnFullScreen: true,
    },
  },
};

export default config;
