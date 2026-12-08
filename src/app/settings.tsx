import { useCallback, useState } from 'react';
import { Alert, Linking, PermissionsAndroid, Platform, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as IntentLauncher from 'expo-intent-launcher';
import { canSendSmsDirectly, isAvailable as nativeHelpersAvailable } from '../../modules/device-actions/src';
import { getLocationPermissions, requestLocationPermissions, syncGeofences } from '../lib/geofencing';
import { connectGmail, disconnectGmail, getConnectedGmail, isGmailConfigured } from '../lib/gmail';
import { setupNotificationChannel } from '../lib/notifications';
import { Button, Card, colors, SectionTitle, styles } from '../components/ui';

function Status({ ok, okText, badText }: { ok: boolean; okText: string; badText: string }) {
  return <Text style={{ color: ok ? colors.success : colors.warning, fontWeight: '600', marginBottom: 8 }}>{ok ? `✓ ${okText}` : `⚠️ ${badText}`}</Text>;
}

export default function SettingsScreen() {
  const [loc, setLoc] = useState({ foreground: false, background: false });
  const [notif, setNotif] = useState(false);
  const [sms, setSms] = useState(false);
  const [gmail, setGmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setLoc(await getLocationPermissions());
    setNotif((await Notifications.getPermissionsAsync()).granted);
    setSms(canSendSmsDirectly());
    if (isGmailConfigured()) setGmail(await getConnectedGmail().catch(() => null));
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const askLocation = async () => {
    if (Platform.OS === 'android') {
      Alert.alert(
        'Allow location all the time',
        'On the next screen choose "Allow all the time". This lets your zones work when the app is closed.',
        [{ text: 'Continue', onPress: async () => { await requestLocationPermissions(); await syncGeofences().catch(() => {}); refresh(); } }],
      );
    } else {
      const r = await requestLocationPermissions();
      if (!r.background) {
        Alert.alert('Choose "Always"', 'In Settings, open Location and choose "Always", with Precise Location on.', [
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
          { text: 'Later', style: 'cancel' },
        ]);
      }
      await syncGeofences().catch(() => {});
      refresh();
    }
  };

  const askNotifications = async () => {
    await setupNotificationChannel();
    const r = await Notifications.requestPermissionsAsync();
    if (!r.granted) Linking.openSettings();
    refresh();
  };

  const askSms = async () => {
    const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.SEND_SMS);
    if (r === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) Linking.openSettings();
    refresh();
  };

  const toggleGmail = async () => {
    setBusy(true);
    try {
      if (gmail) {
        await disconnectGmail();
        setGmail(null);
      } else {
        setGmail(await connectGmail());
      }
    } catch (e) {
      Alert.alert('Google sign-in failed', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <SectionTitle>Permissions</SectionTitle>
      <Card>
        <Text style={styles.title}>📍 Location</Text>
        <Status ok={loc.background} okText='Always allowed' badText={loc.foreground ? 'Only while using the app' : 'Not allowed'} />
        {!loc.background && <Button small title="Allow location" onPress={askLocation} />}
      </Card>
      <Card>
        <Text style={styles.title}>🔔 Notifications</Text>
        <Status ok={notif} okText="Allowed" badText="Not allowed (reminders and one-tap actions need this)" />
        {!notif && <Button small title="Allow notifications" onPress={askNotifications} />}
      </Card>
      {Platform.OS === 'android' && (
        <Card>
          <Text style={styles.title}>💬 Send SMS automatically</Text>
          {nativeHelpersAvailable ? (
            <>
              <Status ok={sms} okText="Allowed" badText="Not allowed (SMS will need a tap)" />
              {!sms && <Button small title="Allow SMS" onPress={askSms} />}
            </>
          ) : (
            <Text style={styles.muted}>Needs the installed app build (not Expo Go).</Text>
          )}
        </Card>
      )}
      {Platform.OS === 'android' && (
        <Card>
          <Text style={styles.title}>🔋 Battery</Text>
          <Text style={[styles.muted, { marginBottom: 8 }]}>
            Some phones (Samsung, Xiaomi and others) stop background apps to save battery. Set Geo Automations to "Unrestricted" so zones keep working.
          </Text>
          <Button
            small
            variant="secondary"
            title="Open battery settings"
            onPress={() => IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS).catch(() => Linking.openSettings())}
          />
        </Card>
      )}

      <SectionTitle>Accounts</SectionTitle>
      <Card>
        <Text style={styles.title}>📧 Gmail</Text>
        {isGmailConfigured() ? (
          <>
            <Status ok={!!gmail} okText={`Connected as ${gmail}`} badText="Not connected (email actions will fail)" />
            <Button small variant={gmail ? 'danger' : 'primary'} title={gmail ? 'Disconnect' : 'Connect Google account'} onPress={toggleGmail} disabled={busy} />
            <Text style={styles.hint}>Emails are sent from your own Gmail. The app can only send, it can't read your mail.</Text>
          </>
        ) : (
          <Text style={styles.muted}>Gmail isn't set up in this build yet. See "Gmail setup" in the README.</Text>
        )}
      </Card>

      <SectionTitle>How it works</SectionTitle>
      <Card>
        <Text style={{ color: colors.text, lineHeight: 21 }}>
          {'• Email: sent automatically.\n'}
          {Platform.OS === 'android' ? '• SMS: sent automatically.\n' : '• SMS: a notification appears; tap, then Send (Apple rule).\n'}
          {'• WhatsApp: a notification appears; tap it and press Send (WhatsApp rule).\n'}
          {'• Reminder: automatic notification.\n'}
          {'• Open app: tap the notification (phone rule).\n\n'}
          {'Zones of 150 m or more work best. Triggers can take a minute or two, especially when walking.'}
        </Text>
      </Card>
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}
