import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, PermissionsAndroid, Platform, Pressable, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Contacts from 'expo-contacts';
import { canSendSmsDirectly, isAvailable as nativeHelpersAvailable } from '../../modules/device-actions/src';
import { getLocationPermissions, requestLocationPermissions, syncGeofences } from '../lib/geofencing';
import { setupNotificationChannel } from '../lib/notifications';
import { colors, onColor, radius, type } from '../theme';
import { t } from '../i18n';
import { Icon, s } from './ui';

type Row = { key: string; icon: string; title: string; ok: boolean; status: string; onPress?: () => void };

function PermissionRow({ row, last }: { row: Row; last: boolean }) {
  return (
    <Pressable
      onPress={row.ok ? undefined : row.onPress}
      accessibilityRole={row.ok || !row.onPress ? undefined : 'button'}
      accessibilityLabel={`${row.title}: ${row.status}`}
      accessibilityHint={row.ok || !row.onPress ? undefined : t('allow')}
      style={[s.row, { paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderColor: colors.line }]}
    >
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: row.ok ? colors.arriveSoft : colors.warningSoft, alignItems: 'center', justifyContent: 'center', marginEnd: 12 }}>
        <Icon name={row.icon} size={19} color={row.ok ? colors.arrive : colors.warning} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.body, { fontWeight: '700' }]}>{row.title}</Text>
        <Text style={[type.small, { marginTop: 2 }]}>{row.status}</Text>
      </View>
      {row.ok ? (
        <Icon name="checkmark-circle" size={22} color={colors.arrive} />
      ) : row.onPress ? (
        <View style={{ backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 }}>
          <Text style={{ color: onColor(colors.primary), fontWeight: '700', fontSize: 13 }}>{t('allow')}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Live list of the permissions the app needs, each with an Allow button. */
export function PermissionsPanel({ showBattery = true }: { showBattery?: boolean }) {
  const [loc, setLoc] = useState({ foreground: false, background: false });
  const [notif, setNotif] = useState(false);
  const [sms, setSms] = useState(false);
  const [contacts, setContacts] = useState(false);

  const refresh = useCallback(async () => {
    setLoc(await getLocationPermissions());
    setNotif((await Notifications.getPermissionsAsync()).granted);
    setSms(canSendSmsDirectly());
    setContacts((await Contacts.getPermissionsAsync()).granted);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refresh() sets state only after awaiting the OS
    refresh();
    // Re-check when coming back from the phone's Settings app.
    const sub = AppState.addEventListener('change', (st) => st === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const askLocation = () => {
    const go = async () => {
      const r = await requestLocationPermissions();
      if (!r.background && Platform.OS === 'ios') {
        Alert.alert(t('permLocationIosTitle'), t('permLocationIosText'), [
          { text: t('later'), style: 'cancel' },
          { text: t('openSettings'), onPress: () => Linking.openSettings() },
        ]);
      }
      await syncGeofences().catch(() => {});
      refresh();
    };
    if (Platform.OS === 'android') {
      // Google Play's "prominent disclosure": shown before the location permission prompts.
      Alert.alert(t('permLocationAndroidTitle'), t('permLocationAndroidText'), [
        { text: t('later'), style: 'cancel' },
        { text: t('continue'), onPress: go },
      ]);
    } else {
      go();
    }
  };

  const askNotifications = async () => {
    await setupNotificationChannel();
    const r = await Notifications.requestPermissionsAsync();
    if (!r.granted && !r.canAskAgain) Linking.openSettings();
    refresh();
  };

  const askSms = async () => {
    const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.SEND_SMS);
    if (r === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) Linking.openSettings();
    refresh();
  };

  const askContacts = async () => {
    const r = await Contacts.requestPermissionsAsync();
    if (!r.granted && !r.canAskAgain) Linking.openSettings();
    refresh();
  };

  const rows: Row[] = [
    {
      key: 'loc',
      icon: 'navigate',
      title: t('permLocation'),
      ok: loc.background,
      status: loc.background ? t('permLocationOk') : loc.foreground ? t('permLocationPartial') : t('permLocationNo'),
      onPress: askLocation,
    },
    {
      key: 'notif',
      icon: 'notifications',
      title: t('permNotifications'),
      ok: notif,
      status: notif ? t('permNotificationsOk') : t('permNotificationsNo'),
      onPress: askNotifications,
    },
    {
      key: 'contacts',
      icon: 'people',
      title: t('permContacts'),
      ok: contacts,
      status: contacts ? t('permContactsOk') : t('permContactsNo'),
      onPress: askContacts,
    },
  ];
  if (Platform.OS === 'android') {
    rows.push({
      key: 'sms',
      icon: 'chatbubble-ellipses',
      title: t('permSms'),
      ok: sms,
      status: !nativeHelpersAvailable ? t('permSmsUnavailable') : sms ? t('permSmsOk') : t('permSmsNo'),
      onPress: nativeHelpersAvailable ? askSms : undefined,
    });
  }

  return (
    <View>
      <View style={[s.card, { paddingVertical: 4 }]}>
        {rows.map((r, i) => (
          <PermissionRow key={r.key} row={r} last={i === rows.length - 1} />
        ))}
      </View>
      {showBattery && Platform.OS === 'android' ? (
        <View style={s.card}>
          <View style={[s.row, { marginBottom: 8 }]}>
            <Icon name="battery-charging" size={20} color={colors.inkSoft} />
            <Text style={[type.body, { fontWeight: '700', marginStart: 10 }]}>{t('permBattery')}</Text>
          </View>
          <Text style={[type.small, { marginBottom: 10 }]}>{t('permBatteryText')}</Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            onPress={() =>
              IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS).catch(() => Linking.openSettings())
            }
          >
            <Text style={{ color: colors.primary, fontWeight: '700' }}>{t('permBatteryButton')}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
