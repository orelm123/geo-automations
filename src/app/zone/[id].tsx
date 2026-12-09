import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import Slider from '@react-native-community/slider';
import { PlaceMap } from '../../components/map/PlaceMap';
import { RuleEditor } from '../../components/RuleEditor';
import { ActionEditor, blankAction, validateAction } from '../../components/ActionEditor';
import { Button, Chip, Field, Icon, IconButton, s, SectionLabel } from '../../components/ui';
import { deleteZone, emptyRule, getZone, newId, saveZone } from '../../lib/storage';
import { MIN_RADIUS, resetZoneState, syncGeofences } from '../../lib/geofencing';
import { boundingCircle, shapeSpan } from '../../lib/shape';
import { handleZoneEvent } from '../../lib/engine';
import { isValidWindow } from '../../lib/conditions';
import { addressFor, PlaceResult, searchPlaces } from '../../lib/address';
import { actionTypeName, recipientLabel } from '../../lib/actions';
import { TEMPLATES } from '../../lib/templates';
import { Action, TriggerKind, Zone, ZONE_KINDS } from '../../lib/types';
import { colors, isDark, KIND_STYLE, radius, type, useThemeVersion } from '../../theme';
import { t, TranslationKey, useLanguageVersion } from '../../i18n';

const MAX_RADIUS = 2000;

function newZone(): Zone {
  return {
    id: newId(),
    name: '',
    kind: 'home',
    latitude: 32.0853, // until the phone's location arrives
    longitude: 34.7818,
    radius: 150,
    enabled: true,
    onEnter: emptyRule(),
    onExit: { ...emptyRule(), enabled: false },
  };
}

/** People who get a message automatically (no tap) from this place: email, and SMS on Android. */
function autoRecipients(z?: Zone): string[] {
  if (!z || !z.enabled) return [];
  const out: string[] = [];
  for (const rule of [z.onEnter, z.onExit]) {
    if (!rule.enabled) continue;
    for (const a of rule.actions) {
      if (a.type === 'email' || (a.type === 'sms' && Platform.OS === 'android')) {
        for (const r of a.to) {
          const who = recipientLabel(r);
          if (!out.includes(who)) out.push(who);
        }
      }
    }
  }
  return out;
}

function formatRadius(m: number) {
  return m >= 1000 ? t('radiusKm', { km: (m / 1000).toFixed(1) }) : t('radiusMeters', { m });
}

export default function ZoneScreen() {
  useThemeVersion();
  useLanguageVersion();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const [zone, setZone] = useState<Zone>(() => (isNew ? newZone() : getZone(id) ?? newZone()));
  const [editing, setEditing] = useState<{ trigger: TriggerKind; action: Action } | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const [mapTouch, setMapTouch] = useState(false);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [findingAddress, setFindingAddress] = useState(() => !isNew && !getZone(id)?.address);
  const [usedTemplate, setUsedTemplate] = useState<string | null>(null);
  const addressReq = useRef(0);
  const [mode, setMode] = useState<'circle' | 'shape'>(() => (zone.shape && zone.shape.length > 2 ? 'shape' : 'circle'));
  const [drawing, setDrawing] = useState(false);

  const set = (patch: Partial<Zone>) => setZone((z) => ({ ...z, ...patch }));

  /** Finds a readable street address for a spot (skipped when it's already known). */
  const lookupAddress = async (latitude: number, longitude: number, known?: string) => {
    const req = ++addressReq.current;
    if (known) {
      setFindingAddress(false);
      return;
    }
    setFindingAddress(true);
    const address = await addressFor(latitude, longitude);
    if (req !== addressReq.current) return; // a newer move happened
    setFindingAddress(false);
    set({ address: address ?? undefined });
  };

  /**
   * Moves the place and looks up a readable address for it. In "draw" mode a
   * new spot clears the old drawing and starts drawing mode there.
   */
  const moveTo = async (latitude: number, longitude: number, opts: { recenter?: boolean; address?: string } = {}) => {
    set({ latitude, longitude, ...(opts.address ? { address: opts.address } : {}), ...(mode === 'shape' ? { shape: undefined } : {}) });
    if (mode === 'shape') setDrawing(true);
    if (opts.recenter) setFocusKey((k) => k + 1);
    await lookupAddress(latitude, longitude, opts.address);
  };

  /** A finished freehand drawing from the map. */
  const onShape = (points: { lat: number; lng: number }[]) => {
    const c = boundingCircle(points);
    set({ shape: points, latitude: c.latitude, longitude: c.longitude, radius: Math.max(MIN_RADIUS, c.radius) });
    setDrawing(false);
    lookupAddress(c.latitude, c.longitude).catch(() => {});
  };

  const chooseMode = (m: 'circle' | 'shape') => {
    if (m === mode) return;
    setMode(m);
    if (m === 'shape') {
      setDrawing(true);
    } else {
      setDrawing(false);
      set({ shape: undefined, radius: Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, zone.radius)) });
    }
  };

  const goToMyLocation = async (silent = false) => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) {
      if (!silent) Alert.alert(t('zoneLocationNeeded'), t('zoneLocationNeededText'));
      return;
    }
    const last = await Location.getLastKnownPositionAsync().catch(() => null);
    if (last) {
      setMe({ lat: last.coords.latitude, lng: last.coords.longitude });
      if (silent) await moveTo(last.coords.latitude, last.coords.longitude, { recenter: true });
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
    if (pos) {
      setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      await moveTo(pos.coords.latitude, pos.coords.longitude, { recenter: true });
    }
  };

  useEffect(() => {
    // Places saved by the first version have no address yet: look it up once.
    if (!isNew && !zone.address) {
      const req = ++addressReq.current;
      addressFor(zone.latitude, zone.longitude)
        .then((address) => {
          if (req !== addressReq.current) return;
          setFindingAddress(false);
          if (address) set({ address });
        })
        .catch(() => setFindingAddress(false));
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set only after awaiting the location permission
    if (isNew) goToMyLocation(true).catch(() => {});
    else
      Location.getForegroundPermissionsAsync()
        .then(async (p) => {
          if (!p.granted) return;
          const pos = await Location.getLastKnownPositionAsync();
          if (pos) setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        })
        .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const search = async () => {
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    try {
      setResults(await searchPlaces(q));
    } catch {
      setResults([]);
      Alert.alert(t('zoneSearchFailed'));
    } finally {
      setSearching(false);
    }
  };

  const pickResult = (r: PlaceResult) => {
    setResults(null);
    setQuery('');
    moveTo(r.latitude, r.longitude, { recenter: true, address: r.address });
  };

  const applyTemplate = (key: string) => {
    const tpl = TEMPLATES.find((x) => x.key === key);
    if (!tpl) return;
    setUsedTemplate(key);
    set({ kind: tpl.kind, name: zone.name || t(tpl.name), ...tpl.build() });
  };

  const save = async () => {
    if (!zone.name.trim()) return Alert.alert(t('zoneNeedName'));
    if (mode === 'shape' && !(zone.shape && zone.shape.length > 2)) return Alert.alert(t('drawNeedShape'));
    for (const rule of [zone.onEnter, zone.onExit]) {
      if (!isValidWindow(rule.conditions)) return Alert.alert(t('zoneBadTime'));
      if (!rule.enabled) continue;
      for (const a of rule.actions) {
        const err = validateAction(a);
        if (err) return Alert.alert(actionTypeName(a.type), err);
      }
    }
    const before = getZone(zone.id);
    // Safety check: people who will now get messages with no tap from you.
    const added = autoRecipients(zone).filter((who) => !autoRecipients(before).includes(who));
    if (added.length > 0) {
      Alert.alert(t('autoSendTitle'), t('autoSendText', { who: added.join(', ') }), [
        { text: t('cancel'), style: 'cancel' },
        { text: t('save'), onPress: () => commit(before) },
      ]);
      return;
    }
    await commit(before);
  };

  const commit = async (before: Zone | undefined) => {
    // If the place moved or was redrawn, measure inside/outside again from scratch.
    const geo = (z?: Zone) => (z ? JSON.stringify([z.latitude, z.longitude, z.radius, z.shape ?? null]) : '');
    if (before && geo(before) !== geo(zone)) resetZoneState(zone.id);
    saveZone({ ...zone, name: zone.name.trim() });
    const res = await syncGeofences().catch(() => 'ok' as const);
    if (res === 'iosLimit') Alert.alert(t('zoneSavedWarning'), t('zoneIosLimit'));
    router.back();
  };

  const remove = () =>
    Alert.alert(t('zoneDeleteConfirmTitle'), t('zoneDeleteConfirmText', { name: zone.name }), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          deleteZone(zone.id);
          await syncGeofences().catch(() => {});
          router.back();
        },
      },
    ]);

  const test = (trigger: TriggerKind) => {
    const rule = trigger === 'enter' ? zone.onEnter : zone.onExit;
    for (const a of rule.actions) {
      const err = validateAction(a);
      if (err) return Alert.alert(actionTypeName(a.type), err);
    }
    Alert.alert(t('ruleTestTitle'), t('ruleTestText'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('run'),
        onPress: async () => {
          await handleZoneEvent({ ...zone, name: zone.name.trim() || t(`kind_${zone.kind}` as TranslationKey) }, trigger, true);
          router.push('/log');
        },
      },
    ]);
  };

  const saveAction = (a: Action) => {
    if (!editing) return;
    const key = editing.trigger === 'enter' ? 'onEnter' : 'onExit';
    const rule = zone[key];
    const exists = rule.actions.some((x) => x.id === a.id);
    set({ [key]: { ...rule, actions: exists ? rule.actions.map((x) => (x.id === a.id ? a : x)) : [...rule.actions, a] } });
    setEditing(null);
  };

  const k = KIND_STYLE[zone.kind];

  return (
    <View style={s.screen}>
      <Stack.Screen
        options={{
          title: isNew ? t('zoneNew') : t('zoneEdit'),
          headerRight: () => (
            <Pressable onPress={save} hitSlop={10} accessibilityRole="button">
              <Text style={{ color: colors.primary, fontSize: 17, fontWeight: '700' }}>{t('save')}</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView scrollEnabled={!mapTouch} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {isNew ? (
          <>
            <SectionLabel style={{ marginTop: 0 }}>{t('zoneTemplates')}</SectionLabel>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18, marginBottom: 8 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 10 }}>
              {TEMPLATES.map((tpl) => {
                const on = usedTemplate === tpl.key;
                const ks = KIND_STYLE[tpl.kind];
                return (
                  <Pressable
                    key={tpl.key}
                    onPress={() => applyTemplate(tpl.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    style={[s.card, { width: 170, marginBottom: 4, borderWidth: 2, borderColor: on ? ks.color : 'transparent' }]}
                  >
                    <Icon name={tpl.icon} size={22} color={ks.color} />
                    <Text style={[type.body, { fontWeight: '700', marginTop: 8 }]}>{t(tpl.title)}</Text>
                    <Text style={[type.small, { marginTop: 3 }]} numberOfLines={3}>{t(tpl.desc)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        ) : null}

        <Field label={t('zoneName')} value={zone.name} onChangeText={(name) => set({ name })} placeholder={t('zoneNamePlaceholder')} />

        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink, marginBottom: 8 }}>{t('zoneKind')}</Text>
        <View style={[s.wrap, { marginBottom: 12 }]}>
          {ZONE_KINDS.map((kind) => (
            <Chip
              key={kind}
              icon={KIND_STYLE[kind].icon}
              label={t(`kind_${kind}` as TranslationKey)}
              selected={zone.kind === kind}
              color={KIND_STYLE[kind].color}
              onPress={() => set({ kind })}
            />
          ))}
        </View>

        {/* Search */}
        <View style={[s.row, { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingStart: 12, marginBottom: 10 }]}>
          <Icon name="search" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={(q) => {
              setQuery(q);
              if (!q) setResults(null);
            }}
            placeholder={t('zoneSearchPlaceholder')}
            accessibilityLabel={t('zoneSearchPlaceholder')}
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            onSubmitEditing={search}
            style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 10, fontSize: 16, color: colors.ink }}
          />
          {searching ? (
            <ActivityIndicator color={colors.primary} style={{ marginEnd: 12 }} />
          ) : query ? (
            <Pressable onPress={search} hitSlop={8} accessibilityRole="button" style={{ paddingHorizontal: 12, paddingVertical: 8 }}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>{t('search')}</Text>
            </Pressable>
          ) : null}
        </View>
        {results ? (
          <View style={[s.card, { paddingVertical: 4, marginTop: -2 }]}>
            {results.length === 0 ? (
              <Text accessibilityLiveRegion="polite" style={[type.small, { paddingVertical: 12 }]}>{t('zoneSearchNoResults')}</Text>
            ) : (
              results.map((r, i) => (
                <Pressable key={`${r.latitude},${r.longitude}`} onPress={() => pickResult(r)} accessibilityRole="button" style={[s.row, { paddingVertical: 12, borderBottomWidth: i < results.length - 1 ? 1 : 0, borderColor: colors.line }]}>
                  <Icon name="location-outline" size={18} color={colors.inkSoft} />
                  <Text style={[type.body, { marginStart: 10, flex: 1 }]} numberOfLines={2}>{r.address}</Text>
                </Pressable>
              ))
            )}
          </View>
        ) : null}

        {/* Shape: circle or drawn by hand */}
        <View style={[s.row, { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 4, marginBottom: 10 }]}>
          {(['circle', 'shape'] as const).map((m) => {
            const on = mode === m;
            return (
              <Pressable
                key={m}
                onPress={() => chooseMode(m)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={[s.row, { flex: 1, justifyContent: 'center', paddingVertical: 10, borderRadius: radius.sm, backgroundColor: on ? colors.surface : 'transparent' }]}
              >
                <Icon name={m === 'circle' ? 'ellipse-outline' : 'brush-outline'} size={17} color={on ? k.color : colors.muted} />
                <Text style={{ marginStart: 8, fontWeight: '700', color: on ? colors.ink : colors.muted }}>{m === 'circle' ? t('shapeCircle') : t('shapeDrawn')}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Map */}
        <View>
          <PlaceMap
            dark={isDark()}
            height={320}
            pin={{ lat: zone.latitude, lng: zone.longitude, radius: zone.radius, color: k.color, shape: mode === 'shape' ? zone.shape : undefined }}
            focusKey={focusKey}
            me={me}
            drawing={drawing}
            onShape={onShape}
            onPick={(lat, lng) => moveTo(lat, lng)}
            onTouching={setMapTouch}
          />
          <View style={{ position: 'absolute', top: 12, end: 12 }}>
            <IconButton icon="locate" onPress={() => goToMyLocation()} color={colors.primary} label={t('zoneUseMyLocation')} />
          </View>
        </View>
        <View style={[s.row, { marginTop: 10, marginBottom: 4, paddingHorizontal: 4 }]}>
          <Icon name="location" size={16} color={k.color} />
          <Text style={[type.body, { marginStart: 6, flex: 1, fontWeight: '600' }]} numberOfLines={2}>
            {findingAddress ? t('zoneFindingAddress') : zone.address || t('zoneAddressUnknown')}
          </Text>
        </View>
        {mode === 'shape' ? (
          <View style={[s.row, { gap: 8, marginTop: 6, marginBottom: 8 }]}>
            <Button
              small
              variant={drawing ? 'soft' : 'primary'}
              icon={drawing ? 'hand-left-outline' : 'brush'}
              title={drawing ? t('drawCancel') : zone.shape ? t('drawAgain') : t('drawStart')}
              onPress={() => setDrawing((d) => !d)}
            />
            {zone.shape && zone.shape.length > 2 ? (
              <Text style={[type.small, { flex: 1 }]} numberOfLines={2}>
                {t('shapeAcross', { size: formatRadius(shapeSpan(zone.shape)) })}
              </Text>
            ) : null}
          </View>
        ) : null}
        <Text style={[type.small, { paddingHorizontal: 4, marginBottom: 14 }]}>{mode === 'shape' ? t('shapeHint') : t('zoneMapHint')}</Text>

        {/* Size */}
        {mode === 'circle' ? (
        <View style={s.card}>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={[type.body, { fontWeight: '700' }]}>{t('zoneRadius')}</Text>
            <Text style={[type.title, { color: k.color, fontVariant: ['tabular-nums'] }]}>{formatRadius(zone.radius)}</Text>
          </View>
          <Slider
            accessibilityLabel={t('zoneRadius')}
            accessibilityValue={{ text: formatRadius(zone.radius) }}
            style={{ marginTop: 6, height: 40 }}
            minimumValue={MIN_RADIUS}
            maximumValue={MAX_RADIUS}
            step={25}
            value={Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, zone.radius))}
            onValueChange={(v) => set({ radius: Math.round(v) })}
            minimumTrackTintColor={k.color}
            maximumTrackTintColor={colors.line}
            thumbTintColor={k.color}
          />
          <Text style={type.small}>{t('zoneRadiusHint')}</Text>
        </View>
        ) : null}

        <RuleEditor
          title={t('zoneWhenArrive')}
          icon="log-in-outline"
          tint={colors.arrive}
          tintSoft={colors.arriveSoft}
          rule={zone.onEnter}
          onChange={(onEnter) => set({ onEnter })}
          onAddAction={() => setEditing({ trigger: 'enter', action: blankAction('reminder') })}
          onEditAction={(action) => setEditing({ trigger: 'enter', action })}
          onTest={() => test('enter')}
        />
        <RuleEditor
          title={t('zoneWhenLeave')}
          icon="log-out-outline"
          tint={colors.leave}
          tintSoft={colors.leaveSoft}
          rule={zone.onExit}
          onChange={(onExit) => set({ onExit })}
          onAddAction={() => setEditing({ trigger: 'exit', action: blankAction('reminder') })}
          onEditAction={(action) => setEditing({ trigger: 'exit', action })}
          onTest={() => test('exit')}
        />

        <View style={{ gap: 10, marginTop: 8 }}>
          <Button title={t('zoneSave')} icon="checkmark" onPress={save} />
          {!isNew && <Button title={t('zoneDelete')} icon="trash-outline" variant="danger" onPress={remove} />}
        </View>
      </ScrollView>

      <ActionEditor initial={editing?.action ?? null} onSave={saveAction} onCancel={() => setEditing(null)} />
    </View>
  );
}
