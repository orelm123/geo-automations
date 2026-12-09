import { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  I18nManager,
  Pressable,
  StyleProp,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, onColor, onThemeRebuild, radius, shadow, type } from '../theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 20, color = colors.ink }: { name: string; size?: number; color?: string }) {
  return <Ionicons name={name as IconName} size={size} color={color} />;
}

/** Chevron that points "forward" in both left-to-right and right-to-left layouts. */
export const forwardChevron = () => (I18nManager.isRTL ? 'chevron-back' : 'chevron-forward');

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.card, style, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionLabel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginTop: 18, marginBottom: 10, paddingHorizontal: 4 }, style]}>
      <Text style={type.label} accessibilityRole="header">{children}</Text>
    </View>
  );
}

type ButtonVariant = 'primary' | 'accent' | 'soft' | 'ghost' | 'danger';

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  small,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: string;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const palette: Record<ButtonVariant, { bg: string; fg: string }> = {
    primary: { bg: colors.primary, fg: onColor(colors.primary) },
    accent: { bg: colors.accent, fg: onColor(colors.accent) },
    soft: { bg: colors.primarySoft, fg: colors.primary },
    ghost: { bg: 'transparent', fg: colors.primary },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
  };
  const p = palette[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={({ pressed }) => [
        s.button,
        small && s.buttonSmall,
        { backgroundColor: p.bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <View style={s.row}>
          {icon ? <Icon name={icon} size={small ? 16 : 19} color={p.fg} /> : null}
          <Text style={[s.buttonText, small && { fontSize: 14 }, { color: p.fg }, icon ? { marginStart: 8 } : null]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, color = colors.ink, bg = colors.surface, size = 40, label }: { icon: string; onPress: () => void; color?: string; bg?: string; size?: number; label?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 }]}
    >
      <Icon name={icon} size={size * 0.5} color={color} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, icon, color = colors.primary }: { label: string; selected: boolean; onPress: () => void; icon?: string; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[s.chip, selected && { backgroundColor: color, borderColor: color }]}
    >
      {icon ? <Icon name={icon} size={15} color={selected ? onColor(color) : colors.inkSoft} /> : null}
      <Text style={[s.chipText, selected && { color: onColor(color) }, icon ? { marginStart: 6 } : null]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ icon, color, soft, size = 44 }: { icon: string; color: string; soft: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: soft, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size * 0.48} color={color} />
    </View>
  );
}

export function Field({ label, hint, style, ...props }: TextInputProps & { label?: string; hint?: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={s.fieldLabel}>{label}</Text> : null}
      <TextInput
        accessibilityLabel={label ?? props.placeholder}
        accessibilityHint={hint}
        placeholderTextColor={colors.muted}
        style={[s.input, props.multiline && { minHeight: 84, textAlignVertical: 'top' }, style]}
        {...props}
      />
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export function ToggleRow({ label, value, onChange, sub, icon }: { label: string; value: boolean; onChange: (v: boolean) => void; sub?: string; icon?: string }) {
  return (
    <View style={s.toggleRow}>
      {icon ? (
        <View style={{ marginEnd: 12 }}>
          <Icon name={icon} size={20} color={colors.inkSoft} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={s.toggleLabel}>{label}</Text>
        {sub ? <Text style={s.hint}>{sub}</Text> : null}
      </View>
      <Switch accessibilityLabel={label} accessibilityHint={sub} value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.line }} thumbColor={colors.white} ios_backgroundColor={colors.line} />
    </View>
  );
}

export function Notice({ text, tone = 'warning', actionTitle, onAction, icon = 'alert-circle' }: { text: string; tone?: 'warning' | 'info'; actionTitle?: string; onAction?: () => void; icon?: string }) {
  const bg = tone === 'warning' ? colors.warningSoft : colors.primarySoft;
  const fg = tone === 'warning' ? colors.warning : colors.primary;
  return (
    <View style={[s.notice, { backgroundColor: bg }]} accessibilityLiveRegion="polite">
      <Icon name={icon} size={20} color={fg} />
      <Text style={[s.noticeText, { color: colors.inkSoft }]}>{text}</Text>
      {actionTitle && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Text style={{ color: fg, fontWeight: '700' }}>{actionTitle}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: 10 }} />;
}

function buildStyles() {
  return StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 18, paddingBottom: 60 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, marginBottom: 12, ...shadow },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  button: { minHeight: 50, paddingHorizontal: 18, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  buttonSmall: { minHeight: 38, paddingHorizontal: 14, borderRadius: radius.sm + 2 },
  buttonText: { fontSize: 16, fontWeight: '700' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    marginEnd: 8,
    marginBottom: 8,
  },
  chipText: { color: colors.inkSoft, fontWeight: '600', fontSize: 14 },
  fieldLabel: { fontSize: 14, fontWeight: '700', color: colors.ink, marginBottom: 7 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
  hint: { fontSize: 13, color: colors.muted, marginTop: 5, lineHeight: 18 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  toggleLabel: { fontSize: 16, color: colors.ink, fontWeight: '600' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.md, padding: 14, marginBottom: 14 },
  noticeText: { flex: 1, fontSize: 14, lineHeight: 20 },
});
}

/** Shared styles. Rebuilt in place when the theme switches, so `s.card` always matches it. */
export const s = buildStyles();
onThemeRebuild(() => Object.assign(s, buildStyles()));

