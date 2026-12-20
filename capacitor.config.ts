import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kinetic.fitness',
  appName: 'KINETIC',
  webDir: 'dist',
  server: {
    // CRITICAL: keeps Android WebView on https://localhost so Web Crypto API (crypto.subtle) works natively
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#f6f7f9',
  },
};

export default config;
