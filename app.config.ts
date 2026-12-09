import type { ExpoConfig } from 'expo/config';

// Values come from environment variables (see .env.example and README).
const IOS_GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
const BUNDLE_ID = process.env.APP_BUNDLE_ID ?? 'com.orelm.geoautomations';

// Google Sign-In on iOS needs the "reversed" iOS client id as a URL scheme.
const iosUrlScheme = IOS_GOOGLE_CLIENT_ID
  ? `com.googleusercontent.apps.${IOS_GOOGLE_CLIENT_ID.replace('.apps.googleusercontent.com', '')}`
  : 'com.googleusercontent.apps.placeholder';

const config: ExpoConfig = {
  name: 'Geo Automations',
  slug: 'geo-automations',
  scheme: 'geoautomations',
  version: '1.2.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#1E4D40',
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
      backgroundColor: '#1E4D40',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    permissions: ['SEND_SMS'],
    // The app only reads contacts.
    blockedPermissions: ['android.permission.WRITE_CONTACTS'],
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 180,
        resizeMode: 'contain',
        backgroundColor: '#1E4D40',
        dark: { image: './assets/splash-icon.png', backgroundColor: '#1E4D40' },
      },
    ],
    'expo-font',
    'expo-sqlite',
    'expo-secure-store',
    'expo-localization',
    [
      'expo-contacts',
      {
        contactsPermission: 'Geo Automations uses your contacts so you can choose who gets your messages.',
      },
    ],
    [
      'expo-location',
      {
        locationAlwaysAndWhenInUsePermission:
          'Geo Automations uses your location in the background to run your automations when you arrive at or leave a place.',
        locationWhenInUsePermission: 'Geo Automations uses your location to place zones on the map.',
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
        androidForegroundServiceIcon: './assets/notification-icon.png',
      },
    ],
    [
      'expo-notifications',
      {
        color: '#1E4D40',
        icon: './assets/notification-icon.png',
      },
    ],
    ['@react-native-google-signin/google-signin', { iosUrlScheme }],
  ],
  owner: 'orelm123',
  extra: {
    supportsRTL: true,
    eas: { projectId: process.env.EAS_PROJECT_ID ?? '422caf1b-d7ac-4499-8484-5e95f8d48db0' },
  },
};

export default config;
