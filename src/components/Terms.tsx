import { Pressable, Text, View } from 'react-native';
import { Icon } from './ui';
import { colors, radius, type } from '../theme';
import { t, TranslationKey } from '../i18n';

const SECTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/** The full terms of use and privacy text. */
export function TermsText() {
  return (
    <View>
      <Text style={[type.small, { marginBottom: 10 }]}>{t('termsUpdated')}</Text>
      <Text style={[type.body, { color: colors.inkSoft, lineHeight: 22, marginBottom: 6 }]}>{t('termsIntro')}</Text>
      {SECTIONS.map((n) => (
        <View key={n} style={{ marginTop: 16 }}>
          <Text style={[type.body, { fontWeight: '700', marginBottom: 4 }]}>
            {n}. {t(`termsH${n}` as TranslationKey)}
          </Text>
          <Text style={[type.body, { color: colors.inkSoft, lineHeight: 22 }]}>{t(`termsP${n}` as TranslationKey)}</Text>
        </View>
      ))}
    </View>
  );
}

/** "I agree" checkbox. */
export function AgreeBox({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        borderRadius: radius.md,
        backgroundColor: value ? colors.primarySoft : colors.surface,
        borderWidth: 1,
        borderColor: value ? colors.primary : colors.line,
      }}
    >
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 7,
          borderWidth: 2,
          borderColor: value ? colors.primary : colors.muted,
          backgroundColor: value ? colors.primary : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          marginEnd: 12,
        }}
      >
        {value ? <Icon name="checkmark" size={16} color={colors.white} /> : null}
      </View>
      <Text style={[type.body, { flex: 1, fontWeight: '600' }]}>{t('termsAgree')}</Text>
    </Pressable>
  );
}
