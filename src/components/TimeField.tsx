import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { colors, isDark, radius } from '../theme';
import { hhmm, minutesOf } from '../lib/conditions';

function toDate(value: string): Date {
  const m = minutesOf(value) ?? 8 * 60;
  const d = new Date();
  d.setHours(Math.floor(m / 60), m % 60, 0, 0);
  return d;
}

/** A tappable "08:00" that opens the phone's own time picker. */
export function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);

  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 13, color: colors.muted, marginBottom: 6, fontWeight: '600' }}>{label}</Text>
      {Platform.OS === 'ios' ? (
        <View style={{ alignItems: 'flex-start' }}>
          <DateTimePicker
            mode="time"
            display="compact"
            value={toDate(value)}
            locale="en_GB"
            themeVariant={isDark() ? 'dark' : 'light'}
            onValueChange={(_, d) => onChange(hhmm(d))}
          />
        </View>
      ) : (
        <>
          <Pressable
            onPress={() => setOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${value}`}
            style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center', backgroundColor: colors.surface }}
          >
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] }}>{value}</Text>
          </Pressable>
          {open ? (
            <DateTimePicker
              mode="time"
              is24Hour
              value={toDate(value)}
              onValueChange={(_, d) => {
                setOpen(false);
                onChange(hhmm(d));
              }}
              onDismiss={() => setOpen(false)}
            />
          ) : null}
        </>
      )}
    </View>
  );
}
