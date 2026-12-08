import { useEffect, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import { ZoneMap } from '../../components/ZoneMap';
import { RuleEditor } from '../../components/RuleEditor';
import { ActionEditor, blankAction } from '../../components/ActionEditor';
import { Button, Card, Chip, colors, Field, styles } from '../../components/ui';
import { deleteZone, emptyRule, getZone, newId, saveZone } from '../../lib/storage';
import { MIN_RADIUS, syncGeofences } from '../../lib/geofencing';
import { handleZoneEvent } from '../../lib/engine';
import { isValidTime } from '../../lib/conditions';
import type { Action, TriggerKind, Zone } from '../../lib/types';

const RADII = [100, 150, 250, 500, 1000];

function newZone(): Zone {
  return {
    id: newId(),
    name: '',
    latitude: 32.0853, // Tel Aviv until we get your location
    longitude: 34.7818,
    radius: 150,
    enabled: true,
    onEnter: emptyRule(),
    onExit: { ...emptyRule(), enabled: false },
  };
}

export default function ZoneScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const [zone, setZone] = useState<Zone>(() => (isNew ? newZone() : getZone(id) ?? newZone()));
  const [editing, setEditing] = useState<{ trigger: TriggerKind; action: Action } | null>(null);
  const [address, setAddress] = useState('');
  const [mapKey, setMapKey] = useState(0);

  const set = (patch: Partial<Zone>) => setZone((z) => ({ ...z, ...patch }));

  const moveTo = (coords: { latitude: number; longitude: number }, recenter = false) => {
    set(coords);
    if (recenter) setMapKey((k) => k + 1); // re-mount map so the camera follows
  };

  const useMyLocation = async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return Alert.alert('Location needed', 'Allow location access to use your current position.');
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    moveTo({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }, true);
  };

  useEffect(() => {
    if (isNew) useMyLocation().catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const searchAddress = async () => {
    if (!address.trim()) return;
    try {
      const results = await Location.geocodeAsync(address);
      if (!results.length) return Alert.alert('Not found', 'Try a fuller address.');
      moveTo({ latitude: results[0].latitude, longitude: results[0].longitude }, true);
      if (!zone.name) set({ name: address });
    } catch (e) {
      Alert.alert('Search failed', String(e));
    }
  };

  const validationError = (): string | null => {
    if (!zone.name.trim()) return 'Give the zone a name, like Home.';
    for (const r of [zone.onEnter, zone.onExit]) {
      if (!isValidTime(r.conditions.startTime) || !isValidTime(r.conditions.endTime)) return 'Fix the time window (use 24h time like 17:30).';
    }
    return null;
  };

  const save = async () => {
    const err = validationError();
    if (err) return Alert.alert('Almost there', err);
    saveZone({ ...zone, name: zone.name.trim() });
    const warning = await syncGeofences().catch((e) => String(e));
    if (warning) Alert.alert('Saved', warning);
    router.back();
  };

  const remove = () =>
    Alert.alert('Delete zone?', `"${zone.name}" and its actions will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          deleteZone(zone.id);
          await syncGeofences().catch(() => {});
          router.back();
        },
      },
    ]);

  const test = (trigger: TriggerKind) =>
    Alert.alert('Run actions now?', 'Messages will really be sent. Conditions are ignored for this test.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Run',
        onPress: async () => {
          await handleZoneEvent({ ...zone, name: zone.name || 'Test zone' }, trigger, true);
          router.push('/log');
        },
      },
    ]);

  const saveAction = (a: Action) => {
    if (!editing) return;
    const key = editing.trigger === 'enter' ? 'onEnter' : 'onExit';
    const rule = zone[key];
    const exists = rule.actions.some((x) => x.id === a.id);
    set({ [key]: { ...rule, actions: exists ? rule.actions.map((x) => (x.id === a.id ? a : x)) : [...rule.actions, a] } });
    setEditing(null);
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: isNew ? 'New zone' : zone.name || 'Zone',
          headerRight: () => <Text onPress={save} style={{ color: colors.primary, fontSize: 17, fontWeight: '600' }}>Save</Text>,
        }}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Field label="Name" value={zone.name} onChangeText={(name) => set({ name })} placeholder="Home" />

        <View style={[styles.row, { gap: 8, alignItems: 'flex-end' }]}>
          <View style={{ flex: 1 }}>
            <Field label="Find an address" value={address} onChangeText={setAddress} placeholder="Street, city" onSubmitEditing={searchAddress} returnKeyType="search" />
          </View>
          <View style={{ marginBottom: 12 }}>
            <Button small title="Find" onPress={searchAddress} />
          </View>
        </View>

        <ZoneMap key={mapKey} latitude={zone.latitude} longitude={zone.longitude} radius={zone.radius} onPick={(c) => moveTo(c)} />
        <View style={[styles.row, { justifyContent: 'space-between', marginTop: 6, marginBottom: 12 }]}>
          <Text style={styles.hint}>Tap the map to move the pin.</Text>
          <Button small variant="ghost" title="📍 Use my location" onPress={useMyLocation} />
        </View>

        <Card>
          <Text style={styles.label}>Radius: {zone.radius} m</Text>
          <View style={styles.wrap}>
            {RADII.map((r) => (
              <Chip key={r} label={r >= 1000 ? `${r / 1000} km` : `${r} m`} selected={zone.radius === r} onPress={() => set({ radius: r })} />
            ))}
          </View>
          <View style={[styles.row, { gap: 8, marginTop: 4 }]}>
            <Button small variant="secondary" title="− 25 m" onPress={() => set({ radius: Math.max(MIN_RADIUS, zone.radius - 25) })} />
            <Button small variant="secondary" title="+ 25 m" onPress={() => set({ radius: Math.min(5000, zone.radius + 25) })} />
          </View>
          <Text style={styles.hint}>150 m or more works best. Phones can't detect smaller zones reliably.</Text>
        </Card>

        <RuleEditor
          title="🚪 When I arrive"
          rule={zone.onEnter}
          onChange={(onEnter) => set({ onEnter })}
          onAddAction={() => setEditing({ trigger: 'enter', action: blankAction('reminder') })}
          onEditAction={(action) => setEditing({ trigger: 'enter', action })}
          onTest={() => test('enter')}
        />
        <RuleEditor
          title="👋 When I leave"
          rule={zone.onExit}
          onChange={(onExit) => set({ onExit })}
          onAddAction={() => setEditing({ trigger: 'exit', action: blankAction('reminder') })}
          onEditAction={(action) => setEditing({ trigger: 'exit', action })}
          onTest={() => test('exit')}
        />

        <View style={{ gap: 8, marginTop: 8 }}>
          <Button title="Save zone" onPress={save} />
          {!isNew && <Button title="Delete zone" variant="danger" onPress={remove} />}
        </View>
      </ScrollView>

      <ActionEditor initial={editing?.action ?? null} onSave={saveAction} onCancel={() => setEditing(null)} />
    </View>
  );
}
