import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, AppState, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { ErrorBoundaryProps, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useFonts } from 'expo-font';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Notifications from 'expo-notifications';
import { handleNotificationResponse, setupNotificationChannel } from '../lib/notifications';
import { syncGeofences } from '../lib/geofencing';
import { needsRestartForDirection, t, useLanguageVersion } from '../i18n';
import { colors, isDark, useThemeVersion } from '../theme';

// Keep the native splash up until the animated one below is on screen.
SplashScreen.preventAutoHideAsync().catch(() => {});

const BRAND = '#1E4D40';
const MIN_LOADING_MS = 900;

export default function RootLayout() {
  useThemeVersion();
  useLanguageVersion();
  const [fontsLoaded, fontError] = useFonts(Ionicons.font);
  const [minTimeDone, setMinTimeDone] = useState(false);
  const [showLoader, setShowLoader] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setMinTimeDone(true), MIN_LOADING_MS);

    setupNotificationChannel().catch(() => {});
    syncGeofences().catch(() => {});

    // Right-to-left layout only flips when the app starts. Ask the user to
    // reopen it instead of restarting it ourselves (that could get stuck).
    if (needsRestartForDirection()) {
      Alert.alert(t('restartTitle'), t('restartText'));
    }

    // A "one tap" notification opened the app (from closed state)…
    handleNotificationResponse(Notifications.getLastNotificationResponse());
    // …or while it was running.
    const sub = Notifications.addNotificationResponseReceivedListener(handleNotificationResponse);

    // Coming back to the app: make sure every place is still being watched
    // (the system can drop them after a reboot or an update).
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncGeofences().catch(() => {});
    });

    return () => {
      clearTimeout(timer);
      sub.remove();
      appState.remove();
    };
  }, []);

  const dark = isDark();
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [dark]);

  const ready = (fontsLoaded || !!fontError) && minTimeDone;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={showLoader || dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerShadowVisible: false,
          headerTintColor: colors.primary,
          headerTitleStyle: { fontWeight: '700', color: colors.ink },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="terms" options={{ title: t('termsTitle') }} />
        <Stack.Screen name="zone/[id]" options={{ title: t('zoneEdit') }} />
        <Stack.Screen name="log" options={{ title: t('logTitle') }} />
        <Stack.Screen name="settings" options={{ title: t('settingsTitle') }} />
        <Stack.Screen name="privacy" options={{ title: t('privacyTitle') }} />
        <Stack.Screen name="accessibility" options={{ title: t('a11yTitle') }} />
        <Stack.Screen name="licenses" options={{ title: t('licensesTitle') }} />
      </Stack>
      {showLoader ? <LoadingScreen ready={ready} onDone={() => setShowLoader(false)} /> : null}
    </View>
  );
}

/**
 * Animated start screen. It looks exactly like the native splash at first
 * (same color and pin), so the switch is invisible, then rings pulse out of
 * the pin while the app gets ready, and it fades away.
 */
function LoadingScreen({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const [pulse] = useState(() => new Animated.Value(0));
  const [intro] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(1));
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    Animated.timing(intro, { toValue: 1, duration: 600, delay: 150, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    return () => loop.stop();
  }, [pulse, intro]);

  useEffect(() => {
    if (!ready) return;
    Animated.timing(fade, { toValue: 0, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
      if (finished) doneRef.current();
    });
  }, [ready, fade]);

  const ring = (offset: number) => {
    const p = Animated.modulo(Animated.add(pulse, offset), 1);
    return {
      opacity: p.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.45, 0] }),
      transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.55, 2.3] }) }],
    };
  };

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.loader, { opacity: fade }]}
      onLayout={() => SplashScreen.hideAsync().catch(() => {})}
    >
      <View style={styles.center}>
        <Animated.View style={[styles.ring, ring(0)]} />
        <Animated.View style={[styles.ring, ring(0.5)]} />
        <Image source={require('../../assets/splash-icon.png')} style={styles.logo} resizeMode="contain" />
      </View>
      <Animated.View
        style={{
          position: 'absolute',
          bottom: 90,
          alignItems: 'center',
          opacity: intro,
          transform: [{ translateY: intro.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
        }}
      >
        <Text style={styles.name}>{t('appName')}</Text>
        <Text style={styles.tagline}>{t('loadingTagline')}</Text>
      </Animated.View>
    </Animated.View>
  );
}

/** Shown instead of a blank or frozen screen if anything crashes while drawing. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={[styles.loader, { flex: 1, padding: 32 }]}>
      <Image source={require('../../assets/splash-icon.png')} style={{ width: 120, height: 120, marginBottom: 12 }} resizeMode="contain" />
      <Text style={[styles.name, { fontSize: 24, textAlign: 'center' }]}>{t('errorTitle')}</Text>
      <Text style={[styles.tagline, { textAlign: 'center', marginTop: 10, lineHeight: 21 }]}>{t('errorText')}</Text>
      <Text onPress={() => retry()} style={styles.retry} accessibilityRole="button">
        {t('errorRetry')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loader: { backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center' },
  center: { width: 180, height: 180, alignItems: 'center', justifyContent: 'center' },
  ring: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  logo: { width: 180, height: 180 },
  name: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  tagline: { color: 'rgba(255,255,255,0.72)', fontSize: 14, marginTop: 4 },
  retry: {
    marginTop: 26,
    color: BRAND,
    backgroundColor: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
