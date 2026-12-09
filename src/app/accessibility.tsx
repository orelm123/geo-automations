import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LegalText } from '../components/Terms';
import { s } from '../components/ui';
import { useThemeVersion } from '../theme';
import { useLanguageVersion } from '../i18n';

export default function AccessibilityScreen() {
  useThemeVersion();
  useLanguageVersion();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 30 }]}>
      <LegalText prefix="a11y" count={4} updatedKey="a11yUpdated" introKey="a11yIntro" />
    </ScrollView>
  );
}
