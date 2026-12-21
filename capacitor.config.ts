import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Capacitor shell for the Android build of Iron Parley.
 * The web game is bundled into `dist` and copied into the native project.
 */
const config: CapacitorConfig = {
  appId: 'com.ironparley.game',
  appName: 'Iron Parley',
  webDir: 'dist',
  // Paint the WebView with the game's slate so no white/black flash shows
  // between the splash screen and the first frame.
  backgroundColor: '#05070a',
  android: {
    // The game is fully local; no cleartext or mixed content is needed.
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#05070a',
  },
  server: {
    androidScheme: 'https',
  },
}

export default config
