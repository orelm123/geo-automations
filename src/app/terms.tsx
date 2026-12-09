import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSettings, TERMS_VERSION, updateSettings } from '../lib/storage';
import { useStored } from '../lib/useStore';
import { AgreeBox, PrivacyLink, TermsText } from '../components/Terms';
import { Button, Icon, s } from '../components/ui';
import { colors, type, useThemeVersion } from '../theme';
import { t, useLanguageVersion } from '../i18n';

export default function TermsScreen() {
  useThemeVersion();
  useLanguageVersion();
  const insets = useSafeAreaInsets();
  const settings = useStored(getSettings);
  const accepted = settings.termsAccepted >= TERMS_VERSION;
  const [agree, setAgree] = useState(false);

  const accept = () => {
    updateSettings({ termsAccepted: TERMS_VERSION });
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 30 }]}>
      <TermsText />
      <View style={{ marginTop: 12 }}>
        <PrivacyLink />
      </View>
      <View style={{ marginTop: 12, gap: 12 }}>
        {accepted ? (
          <View style={[s.row, { gap: 8 }]}>
            <Icon name="checkmark-circle" size={20} color={colors.arrive} />
            <Text style={[type.small, { color: colors.arrive, fontWeight: '600' }]}>{t('termsAccepted')}</Text>
          </View>
        ) : (
          <>
            <AgreeBox value={agree} onChange={setAgree} />
            <Button title={t('termsAccept')} icon="arrow-forward" onPress={accept} disabled={!agree} />
          </>
        )}
      </View>
    </ScrollView>
  );
}
