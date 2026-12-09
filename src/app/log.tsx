import { Alert, Pressable, SectionList, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { clearLog, getLog } from '../lib/storage';
import { useStored } from '../lib/useStore';
import { runPendingTap } from '../lib/notifications';
import { hhmm } from '../lib/conditions';
import { ACTION_ICONS, ActionStatus, LogEntry } from '../lib/types';
import { Icon, s } from '../components/ui';
import { colors, onColor, radius, type, useThemeVersion } from '../theme';
import { getLanguage, t, useLanguageVersion } from '../i18n';

const STATUS: Record<ActionStatus, { key: 'logSent' | 'logWaiting' | 'logFailed' | 'logSent'; color: string; soft: string; icon: string }> = {
  sent: { key: 'logSent', color: colors.arrive, soft: colors.arriveSoft, icon: 'checkmark' },
  waiting_tap: { key: 'logWaiting', color: colors.warning, soft: colors.warningSoft, icon: 'hand-left-outline' },
  failed: { key: 'logFailed', color: colors.danger, soft: colors.dangerSoft, icon: 'close' },
  skipped: { key: 'logSent', color: colors.muted, soft: colors.surfaceAlt, icon: 'remove' },
};

function dayTitle(time: number) {
  const d = new Date(time);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return t('logToday');
  if (d.toDateString() === yesterday.toDateString()) return t('logYesterday');
  return d.toLocaleDateString();
}

function Entry({ e }: { e: LogEntry }) {
  const enter = e.trigger === 'enter';
  const tint = enter ? colors.arrive : colors.leave;
  return (
    <View style={s.card}>
      <View style={s.row}>
        <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: enter ? colors.arriveSoft : colors.leaveSoft, alignItems: 'center', justifyContent: 'center', marginEnd: 10 }}>
          <Icon name={enter ? 'log-in-outline' : 'log-out-outline'} size={18} color={tint} />
        </View>
        <Text style={[type.title, { flex: 1, fontSize: 16 }]} numberOfLines={1}>
          {enter ? t('logArrived', { zone: e.zoneName }) : t('logLeft', { zone: e.zoneName })}
        </Text>
        <Text style={[type.small, { fontVariant: ['tabular-nums'] }]}>{hhmm(new Date(e.time))}</Text>
      </View>
      {e.skippedReason ? <Text style={[type.small, { marginTop: 8 }]}>{t('logSkipped', { reason: e.skippedReason })}</Text> : null}
      {e.results.map((r, i) => {
        const st = STATUS[r.status];
        return (
          <View key={i} style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: colors.line }}>
            <View style={s.row}>
              <Icon name={ACTION_ICONS[r.type]} size={16} color={colors.inkSoft} />
              <Text style={[type.body, { flex: 1, marginStart: 8 }]} numberOfLines={1}>{r.label}</Text>
              <View style={[s.row, { backgroundColor: st.soft, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 }]}>
                <Icon name={st.icon} size={12} color={st.color} />
                <Text style={{ color: st.color, fontSize: 12, fontWeight: '700', marginStart: 4 }}>{t(st.key)}</Text>
              </View>
            </View>
            {r.detail ? <Text style={[type.small, { marginTop: 4 }]}>{r.detail}</Text> : null}
            {r.tap && (r.status === 'waiting_tap' || r.status === 'failed') ? (
              <Pressable onPress={() => runPendingTap(e.id, i, r.tap!)} accessibilityRole="button" style={[s.row, { marginTop: 8, alignSelf: 'flex-start', backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 }]}>
                <Icon name="play" size={13} color={onColor(colors.primary)} />
                <Text style={{ color: onColor(colors.primary), fontWeight: '700', marginStart: 6, fontSize: 13 }}>{t('logDoItNow')}</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export default function LogScreen() {
  const themeVersion = useThemeVersion();
  useLanguageVersion();
  const log = useStored(getLog);
  const sections: { title: string; data: LogEntry[] }[] = [];
  for (const e of log) {
    const title = dayTitle(e.time);
    const last = sections[sections.length - 1];
    if (last && last.title === title) last.data.push(e);
    else sections.push({ title, data: [e] });
  }

  return (
    <View style={s.screen}>
      <Stack.Screen
        options={{
          headerRight: () =>
            log.length ? (
              <Pressable
                hitSlop={10}
                accessibilityRole="button"
                onPress={() =>
                  Alert.alert(t('logClearConfirm'), undefined, [
                    { text: t('cancel'), style: 'cancel' },
                    { text: t('clear'), style: 'destructive', onPress: clearLog },
                  ])
                }
              >
                <Text style={{ color: colors.danger, fontSize: 16, fontWeight: '600' }}>{t('clear')}</Text>
              </Pressable>
            ) : null,
        }}
      />
      <SectionList
        extraData={`${themeVersion}:${getLanguage()}`}
        sections={sections}
        keyExtractor={(e) => e.id}
        contentContainerStyle={s.content}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => <Text accessibilityRole="header" style={[type.label, { marginTop: 12, marginBottom: 10, paddingHorizontal: 4 }]}>{section.title}</Text>}
        renderItem={({ item }) => <Entry e={item} />}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', marginTop: 60, paddingHorizontal: 30 }}>
            <Icon name="pulse" size={40} color={colors.line} />
            <Text style={[type.small, { textAlign: 'center', marginTop: 12, fontSize: 15, lineHeight: 21 }]}>{t('logEmpty')}</Text>
          </View>
        }
      />
    </View>
  );
}
