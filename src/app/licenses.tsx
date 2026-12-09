import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LICENSES } from '../lib/legal';
import { s } from '../components/ui';
import { colors, type, useThemeVersion } from '../theme';
import { t, useLanguageVersion } from '../i18n';

export default function LicensesScreen() {
  useThemeVersion();
  useLanguageVersion();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 30 }]}>
      <Text style={[type.body, { color: colors.inkSoft, lineHeight: 22, marginBottom: 12 }]}>{t('licensesIntro')}</Text>
      <View style={[s.card, { paddingVertical: 4 }]}>
        {LICENSES.map((l, i) => (
          <View key={l.name} style={{ paddingVertical: 12, borderBottomWidth: i < LICENSES.length - 1 ? 1 : 0, borderColor: colors.line }}>
            <Text style={[type.body, { fontWeight: '700' }]}>{l.name}</Text>
            <Text style={[type.small, { marginTop: 2 }]}>
              {l.license} · {l.copyright}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
