import { Pressable, Switch, Text, View } from 'react-native';
import { describeAction } from '../lib/actions';
import { ACTION_ICONS, Action, Rule } from '../lib/types';
import { colors, onColor, radius, type } from '../theme';
import { dayName, t } from '../i18n';
import { TimeField } from './TimeField';
import { Button, Chip, Divider, Icon, s, ToggleRow } from './ui';

const PRESETS: { key: 'ruleEveryDay' | 'ruleWeekdays' | 'ruleWeekdaysMonFri'; days: number[] }[] = [
  { key: 'ruleEveryDay', days: [] },
  { key: 'ruleWeekdays', days: [0, 1, 2, 3, 4] },
  { key: 'ruleWeekdaysMonFri', days: [1, 2, 3, 4, 5] },
];

const sameDays = (a: number[], b: number[]) => [...a].sort().join(',') === [...b].sort().join(',');

export function RuleEditor({
  title,
  icon,
  tint,
  tintSoft,
  rule,
  onChange,
  onEditAction,
  onAddAction,
  onTest,
}: {
  title: string;
  icon: string;
  tint: string;
  tintSoft: string;
  rule: Rule;
  onChange: (r: Rule) => void;
  onEditAction: (a: Action) => void;
  onAddAction: () => void;
  onTest: () => void;
}) {
  const c = rule.conditions;
  const setC = (patch: Partial<Rule['conditions']>) => onChange({ ...rule, conditions: { ...c, ...patch } });
  // An empty list means "every day", so all pills start lit and a tap turns one off.
  const toggleDay = (d: number) => {
    const base = c.days.length === 0 ? [0, 1, 2, 3, 4, 5, 6] : c.days;
    const days = base.includes(d) ? base.filter((x) => x !== d) : [...base, d];
    if (days.length === 0) return; // keep at least one day
    setC({ days: days.length === 7 ? [] : days });
  };
  const timeOn = c.startTime != null && c.endTime != null;

  const remove = (id: string) => onChange({ ...rule, actions: rule.actions.filter((a) => a.id !== id) });
  const move = (i: number, dir: -1 | 1) => {
    const list = [...rule.actions];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    onChange({ ...rule, actions: list });
  };

  return (
    <View style={[s.card, { padding: 0, overflow: 'hidden' }]}>
      <View style={[s.row, { padding: 16, backgroundColor: rule.enabled ? tintSoft : colors.surface }]}>
        <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: tint, alignItems: 'center', justifyContent: 'center', marginEnd: 12 }}>
          <Icon name={icon} size={19} color={onColor(tint)} />
        </View>
        <Text style={[type.title, { flex: 1 }]} accessibilityRole="header">{title}</Text>
        <Switch accessibilityLabel={t('a11yRuleSwitch', { title })} value={rule.enabled} onValueChange={(enabled) => onChange({ ...rule, enabled })} trackColor={{ true: tint, false: colors.line }} thumbColor={colors.white} ios_backgroundColor={colors.line} />
      </View>

      {rule.enabled && (
        <View style={{ padding: 16, paddingTop: 12 }}>
          <Text style={[type.label, { marginBottom: 8 }]} accessibilityRole="header">{t('ruleActions')}</Text>
          {rule.actions.length === 0 ? <Text style={[type.small, { marginBottom: 10 }]}>{t('ruleNoActions')}</Text> : null}
          {rule.actions.map((a, i) => (
            <View key={a.id} style={[s.row, { paddingVertical: 10, borderBottomWidth: i < rule.actions.length - 1 ? 1 : 0, borderColor: colors.line }]}>
              <Pressable
                style={[s.row, { flex: 1 }]}
                onPress={() => onEditAction(a)}
                accessibilityRole="button"
                accessibilityLabel={describeAction(a)}
                accessibilityHint={t('a11yEditHint')}
              >
                <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', marginEnd: 10 }}>
                  <Icon name={ACTION_ICONS[a.type]} size={17} color={colors.inkSoft} />
                </View>
                <Text style={[type.body, { flex: 1 }]} numberOfLines={2}>
                  {describeAction(a)}
                </Text>
              </Pressable>
              {rule.actions.length > 1 ? (
                <>
                  <Pressable
                    onPress={() => move(i, -1)}
                    hitSlop={10}
                    style={{ padding: 6 }}
                    disabled={i === 0}
                    accessibilityRole="button"
                    accessibilityLabel={t('a11yMoveUp')}
                    accessibilityState={{ disabled: i === 0 }}
                  >
                    <Icon name="arrow-up" size={17} color={i === 0 ? colors.line : colors.muted} />
                  </Pressable>
                  <Pressable
                    onPress={() => move(i, 1)}
                    hitSlop={10}
                    style={{ padding: 6 }}
                    disabled={i === rule.actions.length - 1}
                    accessibilityRole="button"
                    accessibilityLabel={t('a11yMoveDown')}
                    accessibilityState={{ disabled: i === rule.actions.length - 1 }}
                  >
                    <Icon name="arrow-down" size={17} color={i === rule.actions.length - 1 ? colors.line : colors.muted} />
                  </Pressable>
                </>
              ) : null}
              <Pressable
                onPress={() => remove(a.id)}
                hitSlop={10}
                style={{ padding: 6, marginStart: 2 }}
                accessibilityRole="button"
                accessibilityLabel={t('a11yRemoveAction', { what: describeAction(a) })}
              >
                <Icon name="trash-outline" size={18} color={colors.danger} />
              </Pressable>
            </View>
          ))}
          <Button small variant="soft" icon="add" title={t('ruleAddAction')} onPress={onAddAction} style={{ marginTop: 10, alignSelf: 'flex-start' }} />

          <Divider />
          <Text style={[type.label, { marginBottom: 8, marginTop: 4 }]} accessibilityRole="header">{t('ruleWhen')}</Text>
          <View style={s.wrap}>
            {PRESETS.map((p) => (
              <Chip key={p.key} label={t(p.key)} selected={sameDays(c.days, p.days)} onPress={() => setC({ days: p.days })} color={tint} />
            ))}
          </View>
          <View style={[s.row, { justifyContent: 'space-between', marginTop: 2, marginBottom: 6 }]}>
            {[0, 1, 2, 3, 4, 5, 6].map((d) => {
              const on = c.days.length === 0 || c.days.includes(d);
              return (
                <Pressable
                  key={d}
                  onPress={() => toggleDay(d)}
                  hitSlop={4}
                  accessibilityRole="checkbox"
                  accessibilityLabel={dayName(d)}
                  accessibilityState={{ checked: on }}
                  style={{ width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? tint : colors.surfaceAlt }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: on ? onColor(tint) : colors.muted }} maxFontSizeMultiplier={1.4}>{dayName(d)}</Text>
                </Pressable>
              );
            })}
          </View>

          <ToggleRow
            label={t('ruleHoursToggle')}
            value={timeOn}
            onChange={(on) => setC(on ? { startTime: '08:00', endTime: '20:00' } : { startTime: undefined, endTime: undefined })}
          />
          {timeOn && (
            <View style={[s.row, { gap: 12, marginBottom: 8 }]}>
              <TimeField label={t('ruleFrom')} value={c.startTime!} onChange={(startTime) => setC({ startTime })} />
              <TimeField label={t('ruleTo')} value={c.endTime!} onChange={(endTime) => setC({ endTime })} />
            </View>
          )}
          <ToggleRow label={t('ruleOncePerDay')} value={c.oncePerDay} onChange={(oncePerDay) => setC({ oncePerDay })} />

          {rule.actions.length > 0 && (
            <Button small variant="ghost" icon="play" title={t('ruleTest')} onPress={onTest} style={{ marginTop: 6, alignSelf: 'flex-start' }} />
          )}
        </View>
      )}
    </View>
  );
}
