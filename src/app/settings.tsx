import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { deleteAllUserData } from '../lib/deleteData';
import { connectGmail, disconnectGmail, getConnectedGmail, isGmailConfigured } from '../lib/gmail';
import { getSettings, updateSettings } from '../lib/storage';
import { useStored } from '../lib/useStore';
import { syncGeofences } from '../lib/geofencing';
import { PermissionsPanel } from '../components/PermissionsPanel';
import { Button, forwardChevron, Icon, s, SectionLabel, ToggleRow } from '../components/ui';
import { colors, getThemePref, setThemePref, ThemePref, type, useThemeVersion } from '../theme';
import { getLanguage, Language, LANGUAGES, setLanguage, t, TranslationKey, useLanguageVersion } from '../i18n';

export default function SettingsScreen() {
  useThemeVersion();
  useLanguageVersion();
  const settings = useStored(getSettings);
  const [gmail, setGmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lang = getLanguage();

  useFocusEffect(
    useCallback(() => {
      if (isGmailConfigured()) getConnectedGmail().then(setGmail).catch(() => setGmail(null));
    }, []),
  );

  const themePref = getThemePref();

  const chooseLanguage = (code: Language) => {
    if (code === lang) return;
    // Text switches right away; only the left/right direction needs a reopen.
    if (setLanguage(code)) Alert.alert(t('restartTitle'), t('settingsLanguageRestart'));
  };

  const themes: { pref: ThemePref; icon: string; key: TranslationKey }[] = [
    { pref: 'system', icon: 'phone-portrait-outline', key: 'themeSystem' },
    { pref: 'light', icon: 'sunny-outline', key: 'themeLight' },
    { pref: 'dark', icon: 'moon-outline', key: 'themeDark' },
  ];

  const togglePause = (paused: boolean) => {
    updateSettings({ paused });
    syncGeofences().catch(() => {});
  };

  const toggleGmail = async () => {
    setBusy(true);
    try {
      if (gmail) {
        const revoked = await disconnectGmail();
        setGmail(null);
        if (!revoked) Alert.alert(t('gmailDisconnect'), t('gmailRevokeFailed'));
      } else {
        setGmail(await connectGmail());
      }
    } catch (e) {
      Alert.alert(t('gmailFailed'), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteAll = () =>
    Alert.alert(t('deleteAllConfirmTitle'), t('deleteAllConfirmText'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          let revoked = true;
          try {
            revoked = await deleteAllUserData();
            setGmail(null);
          } finally {
            setBusy(false);
          }
          Alert.alert(t('deleteAllDone'), revoked ? undefined : t('gmailRevokeFailed'));
        },
      },
    ]);

  const legalLinks: { icon: string; key: TranslationKey; href: '/terms' | '/privacy' | '/accessibility' | '/licenses' }[] = [
    { icon: 'shield-checkmark-outline', key: 'privacyTitle', href: '/privacy' },
    { icon: 'document-text-outline', key: 'settingsTerms', href: '/terms' },
    { icon: 'accessibility-outline', key: 'a11yTitle', href: '/accessibility' },
    { icon: 'code-slash-outline', key: 'licensesTitle', href: '/licenses' },
  ];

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
            accessibilityRole="radio"
            accessibilityState={{ selected: l.code === lang }}
            style={[s.row, { paddingVertical: 14, borderBottomWidth: i < LANGUAGES.length - 1 ? 1 : 0, borderColor: colors.line }]}
          >
            <Text style={[type.body, { flex: 1, fontWeight: l.code === lang ? '700' : '400' }]}>{l.name}</Text>
            {l.code === lang ? <Icon name="checkmark-circle" size={22} color={colors.primary} /> : null}
          </Pressable>
        ))}
      </View>

      <SectionLabel>{t('settingsAppearance')}</SectionLabel>
      <View style={[s.row, { gap: 8 }]}>
        {themes.map((th) => {
          const on = th.pref === themePref;
          return (
            <Pressable
              key={th.pref}
              onPress={() => setThemePref(th.pref)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={[
                s.card,
                {
                  flex: 1,
                  marginBottom: 0,
                  alignItems: 'center',
                  paddingVertical: 14,
                  paddingHorizontal: 6,
                  borderWidth: 1.5,
                  borderColor: on ? colors.primary : 'transparent',
                  backgroundColor: on ? colors.primarySoft : colors.surface,
                },
              ]}
            >
              <Icon name={th.icon} size={22} color={on ? colors.primary : colors.inkSoft} />
              <Text style={[type.small, { marginTop: 6, fontWeight: '700', textAlign: 'center', color: on ? colors.primary : colors.inkSoft }]}>{t(th.key)}</Text>
            </Pressable>
          );
        })}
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
        <Text style={[type.small, { marginTop: 8 }]}>{t('appName')} 1.2 · Map data © OpenFreeMap, © OpenMapTiles, © OpenStreetMap</Text>
      </View>

      <SectionLabel>{t('settingsPrivacy')}</SectionLabel>
      <View style={[s.card, { paddingVertical: 4 }]}>
        {legalLinks.map((l, i) => (
          <Pressable
            key={l.href}
            onPress={() => router.push(l.href)}
            accessibilityRole="link"
            style={[s.row, { paddingVertical: 14, borderBottomWidth: i < legalLinks.length - 1 ? 1 : 0, borderColor: colors.line }]}
          >
            <Icon name={l.icon} size={20} color={colors.inkSoft} />
            <Text style={[type.body, { flex: 1, marginStart: 12, fontWeight: '600' }]}>{t(l.key)}</Text>
            <Icon name={forwardChevron()} size={18} color={colors.muted} />
          </Pressable>
        ))}
      </View>
      <View style={s.card}>
        <Text style={[type.small, { marginBottom: 12 }]}>{t('deleteAllSub')}</Text>
        <Button small variant="danger" icon="trash-outline" title={t('deleteAllTitle')} onPress={confirmDeleteAll} loading={busy} />
      </View>
    </ScrollView>
  );
}
