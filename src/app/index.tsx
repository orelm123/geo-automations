import { useCallback, useState } from 'react';
import { FlatList, Pressable, Switch, Text, View } from 'react-native';
import { Link, router, Stack, useFocusEffect } from 'expo-router';
import { getZones, saveZone } from '../lib/storage';
import { useStored } from '../lib/useStore';
import { describeConditions } from '../lib/conditions';
import { getLocationPermissions, syncGeofences } from '../lib/geofencing';
import { ACTION_ICONS, Rule, Zone } from '../lib/types';
import { Banner, Button, Card, colors, styles } from '../components/ui';

function ruleSummary(label: string, r: Rule) {
  if (!r.enabled || r.actions.length === 0) return null;
  return `${label}: ${r.actions.map((a) => ACTION_ICONS[a.type]).join(' ')}  ·  ${describeConditions(r.conditions)}`;
}

function ZoneCard({ zone }: { zone: Zone }) {
  const toggle = async (enabled: boolean) => {
    saveZone({ ...zone, enabled });
    await syncGeofences().catch(() => {});
  };
  const enter = ruleSummary('Arrive', zone.onEnter);
  const exit = ruleSummary('Leave', zone.onExit);
  return (
    <Link href={{ pathname: '/zone/[id]', params: { id: zone.id } }} asChild>
      <Pressable>
        <Card>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>📍 {zone.name}</Text>
              <Text style={styles.muted}>{zone.radius} m radius</Text>
            </View>
            <Switch value={zone.enabled} onValueChange={toggle} />
          </View>
          {enter ? <Text style={{ marginTop: 8, color: colors.text }}>{enter}</Text> : null}
          {exit ? <Text style={{ marginTop: 4, color: colors.text }}>{exit}</Text> : null}
          {!enter && !exit ? <Text style={[styles.muted, { marginTop: 8 }]}>No actions yet. Tap to add some.</Text> : null}
        </Card>
      </Pressable>
    </Link>
  );
}

export default function ZonesScreen() {
  const zones = useStored(getZones);
  const [warning, setWarning] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const perms = await getLocationPermissions();
        if (!perms.background) {
          setWarning('Location is not set to "Always". Zones only work in the background with "Always" location access.');
          return;
        }
        setWarning(await syncGeofences().catch((e) => String(e)));
      })();
    }, []),
  );

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={[styles.row, { gap: 16 }]}>
              <Link href="/log">
                <Text style={{ color: colors.primary, fontSize: 16 }}>Log</Text>
              </Link>
              <Link href="/settings">
                <Text style={{ color: colors.primary, fontSize: 16 }}>Settings</Text>
              </Link>
            </View>
          ),
        }}
      />
      <FlatList
        contentContainerStyle={styles.content}
        data={zones}
        keyExtractor={(z) => z.id}
        ListHeaderComponent={
          warning ? <Banner text={warning} actionTitle="Fix in Settings" onAction={() => router.push('/settings')} /> : undefined
        }
        renderItem={({ item }) => <ZoneCard zone={item} />}
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', paddingVertical: 32 }}>
            <Text style={{ fontSize: 40 }}>🗺️</Text>
            <Text style={[styles.title, { marginTop: 8 }]}>No zones yet</Text>
            <Text style={[styles.muted, { textAlign: 'center', marginTop: 6 }]}>
              Add a place like Home or Work, then choose what happens when you arrive or leave.
            </Text>
          </Card>
        }
        ListFooterComponent={
          <View style={{ marginTop: 8 }}>
            <Button title="+ Add zone" onPress={() => router.push({ pathname: '/zone/[id]', params: { id: 'new' } })} />
          </View>
        }
      />
    </View>
  );
}
