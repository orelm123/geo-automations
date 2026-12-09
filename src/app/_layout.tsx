import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { handleNotificationResponse, setupNotificationChannel } from '../lib/notifications';
import { syncGeofences } from '../lib/geofencing';
import { ensureLayoutDirection, t } from '../i18n';
import { colors } from '../theme';

export default function RootLayout() {
  useEffect(() => {
    ensureLayoutDirection().catch(() => {});
    setupNotificationChannel().catch(() => {});
    syncGeofences().catch(() => {});

    // A "one tap" notification opened the app (from closed state)…
    handleNotificationResponse(Notifications.getLastNotificationResponse());
    // …or while it was running.
    const sub = Notifications.addNotificationResponseReceivedListener(handleNotificationResponse);
    return () => sub.remove();
  }, []);

  return (
    <>
      <StatusBar style="dark" />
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
        <Stack.Screen name="zone/[id]" options={{ title: t('zoneEdit') }} />
        <Stack.Screen name="log" options={{ title: t('logTitle') }} />
        <Stack.Screen name="settings" options={{ title: t('settingsTitle') }} />
      </Stack>
    </>
  );
}
