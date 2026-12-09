import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { clearLog, getLog } from '../lib/storage';
import { runPendingTap } from '../lib/notifications';
import { useStored } from '../lib/useStore';
import { ACTION_ICONS, ActionStatus, LogEntry } from '../lib/types';
import { Card, colors, styles } from '../components/ui';

const STATUS: Record<ActionStatus, { text: string; color: string }> = {
  sent: { text: '✓', color: colors.success },
  waiting_tap: { text: 'waiting for tap', color: colors.warning },
  failed: { text: 'failed', color: colors.danger },
  skipped: { text: '…', color: colors.muted },
};

function fmt(t: number) {
  const d = new Date(t);
  const today = new Date().toDateString() === d.toDateString();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return today ? time : `${d.toLocaleDateString()} ${time}`;
}

function Entry({ e }: { e: LogEntry }) {
  return (
    <Card>
      <Text style={styles.title}>
        {fmt(e.time)} · {e.trigger === 'enter' ? 'Arrived at' : 'Left'} {e.zoneName}
      </Text>
      {e.skippedReason ? <Text style={[styles.muted, { marginTop: 4 }]}>Skipped: {e.skippedReason}</Text> : null}
      {e.results.map((r, i) => (
        <View key={i} style={{ marginTop: 6 }}>
          <Text style={{ color: colors.text }}>
            {ACTION_ICONS[r.type]} {r.label || r.type} <Text style={{ color: STATUS[r.status].color, fontWeight: '600' }}>{STATUS[r.status].text}</Text>
          </Text>
          {r.detail ? <Text style={styles.hint}>{r.detail}</Text> : null}
          {r.status === 'waiting_tap' && r.tap ? (
            <Pressable onPress={() => runPendingTap(e.id, i, r.tap!)} style={{ marginTop: 4 }}>
              <Text style={{ color: colors.primary, fontWeight: '600' }}>▶ Do it now</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

export default function LogScreen() {
  const log = useStored(getLog);
  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () =>
            log.length ? (
              <Text
                style={{ color: colors.danger, fontSize: 16 }}
                onPress={() => Alert.alert('Clear log?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear', style: 'destructive', onPress: clearLog }])}
              >
                Clear
              </Text>
            ) : null,
        }}
      />
      <FlatList
        contentContainerStyle={styles.content}
        data={log}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => <Entry e={item} />}
        ListEmptyComponent={<Text style={[styles.muted, { textAlign: 'center', marginTop: 40 }]}>Nothing has run yet.</Text>}
      />
    </View>
  );
}
