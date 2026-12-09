import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { connectGmail, disconnectGmail, getConnectedGmail, isGmailConfigured } from '../lib/gmail';
import { getSettings, updateSettings } from '../lib/storage';
import { useStored } from '../lib/useStore';
import { syncGeofences } from '../lib/geofencing';
import { PermissionsPanel } from '../components/PermissionsPanel';
import { Button, Icon, s, SectionLabel, ToggleRow } from '../components/ui';
import { colors, type } from '../theme';
import { getLanguage, Language, LANGUAGES, setLanguage, t, TranslationKey } from '../i18n';

export default function SettingsScreen() {
  const settings = useStored(getSettings);
  const [gmail, setGmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lang = getLanguage();

  useFocusEffect(
    useCallback(() => {
      if (isGmailConfigured()) getConnectedGmail().then(setGmail).catch(() => setGmail(null));
    }, []),
  );

  const chooseLanguage = (code: Language) => {
    if (code === lang) return;
    Alert.alert(LANGUAGES.find((l) => l.code === code)?.name ?? '', t('settingsLanguageRestart'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('continue'), onPress: () => setLanguage(code) },
    ]);
  };

  const togglePause = (paused: boolean) => {
    updateSettings({ paused });
    syncGeofences().catch(() => {});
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
      Alert.alert(t('gmailFailed'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const how: { icon: string; key: TranslationKey }[] = [
    { icon: 'mail', key: 'howEmail' },
    { icon: 'chatbubble-ellipses', key: Platform.OS === 'android' ? 'howSmsAndroid' : 'howSmsIos' },
    { icon: 'logo-whatsapp', key: 'howWhatsapp' },
    { icon: 'alarm', key: 'howReminder' },
    { icon: 'apps', key: 'howOpenApp' },
  ];

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <SectionLabel style={{ marginTop: 0 }}>{t('settingsLanguage')}</SectionLabel>
      <View style={[s.card, { paddingVertical: 4 }]}>
        {LANGUAGES.map((l, i) => (
          <Pressable
            key={l.code}
            onPress={() => chooseLanguage(l.code)}
            style={[s.row, { paddingVertical: 14, borderBottomWidth: i < LANGUAGES.length - 1 ? 1 : 0, borderColor: colors.line }]}
          >
            <Text style={[type.body, { flex: 1, fontWeight: l.code === lang ? '700' : '400' }]}>{l.name}</Text>
            {l.code === lang ? <Icon name="checkmark-circle" size={22} color={colors.primary} /> : null}
          </Pressable>
        ))}
      </View>

      <SectionLabel>{t('settingsAutomations')}</SectionLabel>
      <View style={s.card}>
        <ToggleRow icon="pause-circle-outline" label={t('settingsPauseAll')} sub={t('settingsPauseAllSub')} value={settings.paused} onChange={togglePause} />
      </View>

      <SectionLabel>{t('settingsPermissions')}</SectionLabel>
      <PermissionsPanel />

      <SectionLabel>{t('settingsAccounts')}</SectionLabel>
      <View style={s.card}>
        <View style={[s.row, { marginBottom: 8 }]}>
          <Icon name="mail" size={20} color={colors.inkSoft} />
          <Text style={[type.body, { fontWeight: '700', marginStart: 10 }]}>{t('gmailTitle')}</Text>
        </View>
        {isGmailConfigured() ? (
          <>
            <Text style={[type.small, { marginBottom: 12, color: gmail ? colors.arrive : colors.warning }]}>
              {gmail ? t('gmailConnected', { email: gmail }) : t('gmailNotConnected')}
            </Text>
            <Button small variant={gmail ? 'danger' : 'primary'} icon={gmail ? 'log-out-outline' : 'logo-google'} title={gmail ? t('gmailDisconnect') : t('gmailConnect')} onPress={toggleGmail} loading={busy} />
            <Text style={[type.small, { marginTop: 10 }]}>{t('gmailHint')}</Text>
          </>
        ) : (
          <Text style={type.small}>{t('gmailNotSetUp')}</Text>
        )}
      </View>

      <SectionLabel>{t('settingsHowItWorks')}</SectionLabel>
      <View style={s.card}>
        {how.map((h) => (
          <View key={h.key} style={[s.row, { paddingVertical: 7 }]}>
            <Icon name={h.icon} size={18} color={colors.inkSoft} />
            <Text style={[type.body, { marginStart: 12, flex: 1 }]}>{t(h.key)}</Text>
          </View>
        ))}
        <Text style={[type.small, { marginTop: 8 }]}>{t('howTiming')}</Text>
      </View>

      <SectionLabel>{t('settingsAbout')}</SectionLabel>
      <View style={s.card}>
        <Text style={type.body}>{t('settingsAboutText')}</Text>
        <Text style={[type.small, { marginTop: 8 }]}>{t('appName')} 1.1 · Map data © OpenStreetMap, © CARTO</Text>
      </View>
    </ScrollView>
  );
}
