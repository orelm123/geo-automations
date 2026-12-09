import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { ensureNotificationPermission, handleNotificationResponse } from '../lib/notifications';
import { syncGeofences } from '../lib/geofencing';
import { colors } from '../components/ui';

export default function RootLayout() {
  useEffect(() => {
    ensureNotificationPermission().catch(() => {});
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
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'My zones' }} />
        <Stack.Screen name="zone/[id]" options={{ title: 'Zone' }} />
        <Stack.Screen name="log" options={{ title: 'Activity log' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      </Stack>
    </>
  );
}
