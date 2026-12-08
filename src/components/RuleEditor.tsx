import { Pressable, Text, View } from 'react-native';
import { describeAction } from '../lib/actions';
import { DAY_NAMES, isValidTime } from '../lib/conditions';
import { ACTION_ICONS, Action, Rule } from '../lib/types';
import { Button, Card, Chip, colors, Field, styles, ToggleRow } from './ui';

export function RuleEditor({
  title,
  rule,
  onChange,
  onEditAction,
  onAddAction,
  onTest,
}: {
  title: string;
  rule: Rule;
  onChange: (r: Rule) => void;
  onEditAction: (a: Action) => void;
  onAddAction: () => void;
  onTest: () => void;
}) {
  const c = rule.conditions;
  const setC = (patch: Partial<Rule['conditions']>) => onChange({ ...rule, conditions: { ...c, ...patch } });
  const toggleDay = (d: number) => setC({ days: c.days.includes(d) ? c.days.filter((x) => x !== d) : [...c.days, d] });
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
    <Card>
      <ToggleRow label={title} value={rule.enabled} onChange={(enabled) => onChange({ ...rule, enabled })} />
      {rule.enabled && (
        <>
          <Text style={[styles.label, { marginTop: 10 }]}>Actions</Text>
          {rule.actions.length === 0 ? <Text style={[styles.muted, { marginBottom: 8 }]}>No actions yet.</Text> : null}
          {rule.actions.map((a, i) => (
            <View key={a.id} style={[styles.row, { paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.border }]}>
              <Pressable style={{ flex: 1 }} onPress={() => onEditAction(a)}>
                <Text style={{ fontSize: 15, color: colors.text }} numberOfLines={1}>
                  {i + 1}. {ACTION_ICONS[a.type]} {describeAction(a)}
                </Text>
              </Pressable>
              <Pressable onPress={() => move(i, -1)} hitSlop={8} style={{ paddingHorizontal: 6 }}>
                <Text style={styles.muted}>↑</Text>
              </Pressable>
              <Pressable onPress={() => move(i, 1)} hitSlop={8} style={{ paddingHorizontal: 6 }}>
                <Text style={styles.muted}>↓</Text>
              </Pressable>
              <Pressable onPress={() => remove(a.id)} hitSlop={8} style={{ paddingHorizontal: 6 }}>
                <Text style={{ color: colors.danger }}>✕</Text>
              </Pressable>
            </View>
          ))}
          <View style={{ marginTop: 10 }}>
            <Button small variant="secondary" title="+ Add action" onPress={onAddAction} />
          </View>

          <Text style={[styles.label, { marginTop: 16 }]}>Only on these days</Text>
          <View style={styles.wrap}>
            {DAY_NAMES.map((d, i) => (
              <Chip key={d} label={d} selected={c.days.includes(i)} onPress={() => toggleDay(i)} />
            ))}
          </View>
          <Text style={styles.hint}>None selected means every day.</Text>

          <ToggleRow
            label="Only between certain hours"
            value={timeOn}
            onChange={(on) => setC(on ? { startTime: '08:00', endTime: '20:00' } : { startTime: undefined, endTime: undefined })}
          />
          {timeOn && (
            <View style={[styles.row, { gap: 10 }]}>
              <View style={{ flex: 1 }}>
                <Field label="From" value={c.startTime} onChangeText={(startTime) => setC({ startTime })} placeholder="08:00" keyboardType="numbers-and-punctuation" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="To" value={c.endTime} onChangeText={(endTime) => setC({ endTime })} placeholder="20:00" keyboardType="numbers-and-punctuation" />
              </View>
            </View>
          )}
          {timeOn && (!isValidTime(c.startTime) || !isValidTime(c.endTime)) ? (
            <Text style={{ color: colors.danger, marginBottom: 8 }}>Use 24-hour time like 17:30</Text>
          ) : null}

          <ToggleRow label="At most once a day" value={c.oncePerDay} onChange={(oncePerDay) => setC({ oncePerDay })} />

          {rule.actions.length > 0 && (
            <View style={{ marginTop: 10 }}>
              <Button small variant="ghost" title="▶ Test these actions now" onPress={onTest} />
            </View>
          )}
        </>
      )}
    </Card>
  );
}
