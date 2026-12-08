import type { ExpoConfig } from 'expo/config';

// Values come from environment variables (see .env.example and README).
const IOS_GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
const ANDROID_MAPS_API_KEY = process.env.GOOGLE_MAPS_ANDROID_API_KEY ?? '';
const BUNDLE_ID = process.env.APP_BUNDLE_ID ?? 'com.orelm.geoautomations';

// Google Sign-In on iOS needs the "reversed" iOS client id as a URL scheme.
const iosUrlScheme = IOS_GOOGLE_CLIENT_ID
  ? `com.googleusercontent.apps.${IOS_GOOGLE_CLIENT_ID.replace('.apps.googleusercontent.com', '')}`
  : 'com.googleusercontent.apps.placeholder';

const config: ExpoConfig = {
  name: 'Geo Automations',
  slug: 'geo-automations',
  scheme: 'geoautomations',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: false,
    infoPlist: {
      // Lets the app check which apps (by URL scheme) are installed for "Open app".
      LSApplicationQueriesSchemes: [
        'whatsapp', 'spotify', 'waze', 'comgooglemaps', 'youtube', 'instagram',
        'fb', 'twitter', 'telegram', 'music', 'shortcuts', 'googlegmail', 'zoomus', 'slack',
      ],
    },
  },
  android: {
    package: BUNDLE_ID,
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    // Without a key, Google Maps would crash the app, so the map is only enabled when one is set.
    ...(ANDROID_MAPS_API_KEY ? { config: { googleMaps: { apiKey: ANDROID_MAPS_API_KEY } } } : {}),
    permissions: ['SEND_SMS'],
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    'expo-sqlite',
    'expo-secure-store',
    'expo-maps',
    [
      'expo-location',
      {
        locationAlwaysAndWhenInUsePermission:
          'Geo Automations uses your location in the background to run your automations when you arrive at or leave a place.',
        locationWhenInUsePermission: 'Geo Automations uses your location to place zones on the map.',
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    [
      'expo-notifications',
      {
        color: '#2563EB',
      },
    ],
    ['@react-native-google-signin/google-signin', { iosUrlScheme }],
  ],
  owner: 'orelm123',
  extra: {
    androidMapsEnabled: Boolean(ANDROID_MAPS_API_KEY),
    eas: { projectId: process.env.EAS_PROJECT_ID ?? '422caf1b-d7ac-4499-8484-5e95f8d48db0' },
  },
};

export default config;
