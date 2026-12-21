import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Capacitor shell for the Android build of Iron Parley.
 * The web game is bundled into `dist` and copied into the native project.
 */
const config: CapacitorConfig = {
  appId: 'com.ironparley.game',
  appName: 'Iron Parley',
  webDir: 'dist',
  android: {
    // The game is fully local; no cleartext or mixed content is needed.
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  server: {
    androidScheme: 'https',
  },
}

export default config
