import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { updateSettings } from '../lib/storage';
import { PermissionsPanel } from '../components/PermissionsPanel';
import { Button, Icon, s } from '../components/ui';
import { colors, radius, type } from '../theme';
import { getLanguage, LANGUAGES, setLanguage, t } from '../i18n';

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<0 | 1>(0);
  const lang = getLanguage();

  const finish = () => {
    updateSettings({ onboarded: true });
    router.replace('/');
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, { paddingTop: insets.top + 30, paddingBottom: insets.bottom + 30 }]}>
      {step === 0 ? (
        <>
          <View style={{ width: 76, height: 76, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>
            <Icon name="navigate" size={38} color={colors.white} />
          </View>
          <Text style={[type.display, { fontSize: 34, lineHeight: 40 }]}>{t('welcomeTitle')}</Text>
          <Text style={[type.body, { color: colors.inkSoft, marginTop: 12, fontSize: 16, lineHeight: 23 }]}>{t('welcomeText')}</Text>

          <View style={[s.row, { gap: 10, marginTop: 26, marginBottom: 30 }]}>
            {[
              { icon: 'log-in-outline', color: colors.arrive, soft: colors.arriveSoft },
              { icon: 'chatbubbles-outline', color: colors.primary, soft: colors.primarySoft },
              { icon: 'alarm-outline', color: colors.accent, soft: colors.accentSoft },
              { icon: 'log-out-outline', color: colors.leave, soft: colors.leaveSoft },
            ].map((b) => (
              <View key={b.icon} style={{ flex: 1, aspectRatio: 1, borderRadius: radius.lg, backgroundColor: b.soft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={b.icon} size={26} color={b.color} />
              </View>
            ))}
          </View>

          <Text style={[type.label, { marginBottom: 10 }]}>{t('welcomeChooseLanguage')}</Text>
          <View style={[s.wrap, { marginBottom: 26 }]}>
            {LANGUAGES.map((l) => {
              const on = l.code === lang;
              return (
                <Pressable
                  key={l.code}
                  onPress={() => !on && setLanguage(l.code)}
                  style={{ paddingVertical: 10, paddingHorizontal: 16, borderRadius: radius.pill, marginEnd: 8, marginBottom: 8, backgroundColor: on ? colors.primary : colors.surface, borderWidth: 1, borderColor: on ? colors.primary : colors.line }}
                >
                  <Text style={{ fontWeight: '700', color: on ? colors.white : colors.inkSoft }}>{l.name}</Text>
                </Pressable>
              );
            })}
          </View>
          <Button title={t('continue')} icon="arrow-forward" onPress={() => setStep(1)} />
        </>
      ) : (
        <>
          <Text style={[type.display, { marginBottom: 8 }]}>{t('welcomePermTitle')}</Text>
          <Text style={[type.body, { color: colors.inkSoft, marginBottom: 20, lineHeight: 22 }]}>{t('welcomePermText')}</Text>
          <PermissionsPanel />
          <View style={{ gap: 10, marginTop: 10 }}>
            <Button title={t('welcomeStart')} variant="accent" onPress={finish} />
            <Button title={t('welcomeSkip')} variant="ghost" onPress={finish} />
          </View>
        </>
      )}
    </ScrollView>
  );
}
