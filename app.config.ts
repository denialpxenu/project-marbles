import { ExpoConfig, ConfigContext } from 'expo/config';

/**
 * Project Marbles — Expo runtime config.
 *
 * Channel-aware metadata: dev / preview / production builds get different
 * names, package IDs, and EAS Update channels so internal testers don't
 * collide with the production app on the Play Store.
 *
 * Env vars (read at EAS Build / `expo start` time):
 *   EAS_BUILD_PROFILE  - "development" | "preview" | "production"
 *   APP_VARIANT        - overrides EAS_BUILD_PROFILE for local builds
 *   EXPO_PROJECT_ID    - set after `eas init` runs
 */

const VARIANT = process.env.APP_VARIANT ?? process.env.EAS_BUILD_PROFILE ?? 'development';

const VARIANT_CONFIG: Record<string, { name: string; pkgSuffix: string; channel: string }> = {
  development: { name: 'Marbles (Dev)', pkgSuffix: '.dev', channel: 'development' },
  preview:     { name: 'Marbles (Preview)', pkgSuffix: '.preview', channel: 'preview' },
  production:  { name: 'Project Marbles', pkgSuffix: '', channel: 'production' },
};

const variant = VARIANT_CONFIG[VARIANT] ?? VARIANT_CONFIG.development;

const BASE_PACKAGE = 'com.onyxmoon.projectmarbles';
const PACKAGE_NAME = `${BASE_PACKAGE}${variant.pkgSuffix}`;

const EAS_PROJECT_ID = process.env.EXPO_PROJECT_ID ?? '3abcefb0-9ba7-4bb3-8bc0-e7989f2f71d1';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: variant.name,
  slug: 'project-marbles',
  scheme: 'projectmarbles',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  newArchEnabled: true,

  // OTA updates — enabled for both `preview` (internal testers) and
  // `production` channels. Disabled in `development` because the dev client
  // bundles JS via Metro at run-time, not via the OTA manifest, and would
  // hang on the empty manifest at u.expo.dev (the grey-screen cause on
  // build #8). The runtimeVersion policy "appVersion" means OTA updates
  // only apply within the same version (e.g. 1.0.0 → 1.0.0); bumping
  // version forces a store build. Once `eas update --branch preview` has
  // published at least once, preview APKs (#19 onward) will check on boot.
  runtimeVersion: { policy: 'appVersion' },
  updates: {
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
    enabled: VARIANT !== 'development',
    checkAutomatically: 'ON_LOAD',
    fallbackToCacheTimeout: 0,
  },

  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#0F172A',
  },

  ios: {
    supportsTablet: true,
    bundleIdentifier: PACKAGE_NAME,
  },

  android: {
    package: PACKAGE_NAME,
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#0F172A',
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
    permissions: [
      'com.google.android.gms.permission.AD_ID',
    ],
  },

  web: {
    favicon: './assets/favicon.png',
  },

  plugins: [
    'expo-router',
    'expo-updates',
    [
      'react-native-google-mobile-ads',
      {
        // EAS Build reads EXPO_PUBLIC_ADMOB_APP_ID_ANDROID at build time.
        // Falls back to Google's official sample app ID (safe in dev, no real ads served).
        androidAppId:
          process.env.EXPO_PUBLIC_ADMOB_APP_ID_ANDROID ||
          'ca-app-pub-3940256099942544~3347511713', // Google test app id
      },
    ],
  ],

  // Build-time constants reachable from JS via Constants.expoConfig.extra
  extra: {
    variant: VARIANT,
    channel: variant.channel,
    eas: { projectId: EAS_PROJECT_ID },
  },
});
