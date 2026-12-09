import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { legalParams } from '../lib/legal';
import { Icon } from './ui';
import { colors, onColor, radius, type } from '../theme';
import { t, TranslationKey } from '../i18n';

/**
 * A legal text made of numbered sections: `${prefix}H1` / `${prefix}P1` and so on.
 * {operator}, {email} and {a11yContact} are filled from src/lib/legal.ts.
 */
export function LegalText({ prefix, count, updatedKey, introKey }: { prefix: string; count: number; updatedKey: TranslationKey; introKey: TranslationKey }) {
  const params = legalParams();
  return (
    <View>
      <Text style={[type.small, { marginBottom: 10 }]}>{t(updatedKey)}</Text>
      <Text style={[type.body, { color: colors.inkSoft, lineHeight: 22, marginBottom: 6 }]}>{t(introKey, params)}</Text>
      {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
        <View key={n} style={{ marginTop: 16 }}>
          <Text accessibilityRole="header" style={[type.body, { fontWeight: '700', marginBottom: 4 }]}>
            {n}. {t(`${prefix}H${n}` as TranslationKey)}
          </Text>
          <Text style={[type.body, { color: colors.inkSoft, lineHeight: 22 }]}>{t(`${prefix}P${n}` as TranslationKey, params)}</Text>
        </View>
      ))}
    </View>
  );
}

/** The full terms of use text. */
export function TermsText() {
  return <LegalText prefix="terms" count={9} updatedKey="termsUpdated" introKey="termsIntro" />;
}

/** Link that opens the privacy policy (used next to the terms). */
export function PrivacyLink() {
  return (
    <Pressable onPress={() => router.push('/privacy')} accessibilityRole="link" hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
      <Icon name="shield-checkmark-outline" size={18} color={colors.primary} />
      <Text style={{ color: colors.primary, fontWeight: '700', marginStart: 8, fontSize: 15 }}>{t('termsReadPrivacy')}</Text>
    </Pressable>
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
        {value ? <Icon name="checkmark" size={16} color={onColor(colors.primary)} /> : null}
      </View>
      <Text style={[type.body, { flex: 1, fontWeight: '600' }]}>{t('termsAgree')}</Text>
    </Pressable>
  );
}
