import * as Notifications from 'expo-notifications';
import * as Linking from 'expo-linking';
import * as IntentLauncher from 'expo-intent-launcher';
import * as SMS from 'expo-sms';
import { Platform } from 'react-native';
import { updateLogResult } from './storage';
import { t } from '../i18n';

export const CHANNEL_ID = 'automations';

/** What happens when the user taps a "one tap" notification (or "Do it now"). */
export type TapAction =
  | { kind: 'openUrl'; url: string }
  | { kind: 'openApp'; androidPackage?: string; url?: string }
  | { kind: 'smsCompose'; to: string[]; body: string };

type TapData = { tap?: TapAction; logId?: string; resultIndex?: number };

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function setupNotificationChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Automations',
      // eslint-disable-next-line import/namespace -- exported via a re-export the linter can't follow
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 100, 200],
    });
  }
}

/** Asks once at startup so reminders and one-tap actions can show up. */
export async function ensureNotificationPermission() {
  await setupNotificationChannel();
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted && perm.canAskAgain) await Notifications.requestPermissionsAsync();
}

export async function showNotification(title: string, body: string, data: TapData = {}) {
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) throw new Error(t('errNotifOff'));
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data, sound: true },
    trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
  });
}

export async function performTap(tap: TapAction) {
  switch (tap.kind) {
    case 'openUrl':
      await Linking.openURL(tap.url);
      return;
    case 'openApp':
      if (Platform.OS === 'android' && tap.androidPackage) {
        IntentLauncher.openApplication(tap.androidPackage);
        return;
      }
      if (tap.url) await Linking.openURL(tap.url);
      return;
    case 'smsCompose':
      await SMS.sendSMSAsync(tap.to, tap.body);
      return;
  }
}

const handled = new Set<string>();

export async function handleNotificationResponse(response: Notifications.NotificationResponse | null) {
  if (!response) return;
  if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
  const id = response.notification.request.identifier;
  if (handled.has(id)) return;
  handled.add(id);
  const data = response.notification.request.content.data as TapData;
  try {
    if (!data?.tap) return;
    await performTap(data.tap);
    if (data.logId != null && data.resultIndex != null) {
      updateLogResult(data.logId, data.resultIndex, { status: 'sent', detail: t('logOpenedNotif') });
    }
  } catch (e) {
    if (data?.logId != null && data.resultIndex != null) {
      updateLogResult(data.logId, data.resultIndex, { status: 'failed', detail: e instanceof Error ? e.message : String(e) });
    }
  } finally {
    Notifications.clearLastNotificationResponse();
  }
}

/** Finishes a "waiting for tap" action from the Activity screen. */
export async function runPendingTap(logId: string, resultIndex: number, tap: TapAction) {
  try {
    await performTap(tap);
    updateLogResult(logId, resultIndex, { status: 'sent', detail: t('logOpenedLog') });
  } catch (e) {
    updateLogResult(logId, resultIndex, { status: 'failed', detail: e instanceof Error ? e.message : String(e) });
  }
}
