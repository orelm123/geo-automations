import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { getLog, getSettings, getZones, saveZone, TERMS_VERSION, updateSettings } from '../lib/storage';
import { useStored } from '../lib/useStore';
import { describeConditions } from '../lib/conditions';
import { getLocationPermissions, syncGeofences } from '../lib/geofencing';
import { ACTION_ICONS, Rule, Zone } from '../lib/types';
import { PlaceMap } from '../components/map/PlaceMap';
import { Badge, Button, Icon, IconButton, Notice, s, SectionLabel } from '../components/ui';
import { colors, isDark, KIND_STYLE, type, useThemeVersion } from '../theme';
import { t, useLanguageVersion } from '../i18n';

function formatRadius(m: number) {
  return m >= 1000 ? t('radiusKm', { km: (m / 1000).toFixed(m % 1000 === 0 ? 0 : 1) }) : t('radiusMeters', { m });
}

function TriggerLine({ label, rule, tint, soft }: { label: string; rule: Rule; tint: string; soft: string }) {
  if (!rule.enabled || rule.actions.length === 0) return null;
  return (
    <View style={[s.row, { marginTop: 10 }]}>
      <View style={{ backgroundColor: soft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginEnd: 8 }}>
        <Text style={{ color: tint, fontWeight: '700', fontSize: 12 }}>{label}</Text>
      </View>
      {rule.actions.slice(0, 5).map((a) => (
        <View key={a.id} style={{ marginEnd: 6 }}>
          <Icon name={ACTION_ICONS[a.type]} size={16} color={colors.inkSoft} />
        </View>
      ))}
      <Text style={[type.small, { flex: 1, marginStart: 4 }]} numberOfLines={1}>
        {describeConditions(rule.conditions)}
      </Text>
    </View>
  );
}

function PlaceCard({ zone }: { zone: Zone }) {
  const k = KIND_STYLE[zone.kind];
  const toggle = (enabled: boolean) => {
    saveZone({ ...zone, enabled });
    syncGeofences().catch(() => {});
  };
  const hasAny = (zone.onEnter.enabled && zone.onEnter.actions.length > 0) || (zone.onExit.enabled && zone.onExit.actions.length > 0);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/zone/[id]', params: { id: zone.id } })}
      accessibilityRole="button"
      accessibilityLabel={[zone.name, zone.address].filter(Boolean).join(', ')}
      accessibilityHint={t('a11yEditHint')}
      // iPhone screen readers can't reach a switch inside a tappable card, so it is also offered as an action.
      accessibilityState={{ checked: zone.enabled }}
      accessibilityActions={[{ name: 'activate' }, { name: 'toggle', label: t('a11yZoneSwitch', { name: zone.name }) }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'toggle') toggle(!zone.enabled);
        else router.push({ pathname: '/zone/[id]', params: { id: zone.id } });
      }}
      style={({ pressed }) => [s.card, { opacity: zone.enabled ? (pressed ? 0.85 : 1) : 0.6 }]}
    >
      <View style={s.row}>
        <Badge icon={k.icon} color={k.color} soft={k.soft} />
        <View style={{ flex: 1, marginHorizontal: 12 }}>
          <Text style={type.title} numberOfLines={1}>{zone.name}</Text>
          <Text style={type.small} numberOfLines={1}>
            {[zone.address, zone.shape && zone.shape.length > 2 ? t('shapeCustom') : formatRadius(zone.radius)].filter(Boolean).join('  ·  ')}
          </Text>
        </View>
        <Switch accessibilityLabel={t('a11yZoneSwitch', { name: zone.name })} value={zone.enabled} onValueChange={toggle} trackColor={{ true: colors.primary, false: colors.line }} thumbColor={colors.white} ios_backgroundColor={colors.line} />
      </View>
      <TriggerLine label={t('arrive')} rule={zone.onEnter} tint={colors.arrive} soft={colors.arriveSoft} />
      <TriggerLine label={t('leave')} rule={zone.onExit} tint={colors.leave} soft={colors.leaveSoft} />
      {!hasAny ? <Text style={[type.small, { marginTop: 10 }]}>{t('homeNoActions')}</Text> : null}
    </Pressable>
  );
}

export default function HomeScreen() {
  useThemeVersion();
  useLanguageVersion();
  const insets = useSafeAreaInsets();
  const zones = useStored(getZones);
  const settings = useStored(getSettings);
  const log = useStored(getLog);
  const [noBackground, setNoBackground] = useState(false);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [mapTouch, setMapTouch] = useState(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const perms = await getLocationPermissions();
        setNoBackground(!perms.background);
        if (perms.foreground) {
          const pos = await Location.getLastKnownPositionAsync().catch(() => null);
          if (pos) setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        }
        syncGeofences().catch(() => {});
      })();
    }, []),
  );

  useEffect(() => {
    syncGeofences().catch(() => {});
  }, [settings.paused]);

  if (!settings.onboarded) return <Redirect href="/welcome" />;
  if (settings.termsAccepted < TERMS_VERSION) return <Redirect href="/terms" />;

  const active = zones.filter((z) => z.enabled).length;
  const subtitle = zones.length === 0 ? t('homeSubtitleNone') : active === 1 ? t('homeSubtitleOneActive') : t('homeSubtitleActive', { count: active });
  const last = log.find((e) => e.results.length > 0 || e.skippedReason);
  const lastText = last ? (last.trigger === 'enter' ? t('logArrived', { zone: last.zoneName }) : t('logLeft', { zone: last.zoneName })) : null;

  return (
    <View style={s.screen}>
      <ScrollView scrollEnabled={!mapTouch} contentContainerStyle={[s.content, { paddingTop: insets.top + 12, paddingBottom: 120 }]}>
        <View style={[s.row, { marginBottom: 18 }]}>
          <View style={{ flex: 1 }}>
            <Text style={type.display} accessibilityRole="header">{t('homeTitle')}</Text>
            <Text style={[type.small, { marginTop: 4, fontSize: 14 }]}>{subtitle}</Text>
          </View>
          <View style={[s.row, { gap: 8 }]}>
            <IconButton icon="time-outline" onPress={() => router.push('/log')} label={t('navLog')} />
            <IconButton icon="settings-outline" onPress={() => router.push('/settings')} label={t('navSettings')} />
          </View>
        </View>

        {settings.paused ? (
          <Notice icon="pause-circle" text={t('homePaused')} actionTitle={t('homeResume')} onAction={() => updateSettings({ paused: false })} />
        ) : noBackground && zones.length > 0 ? (
          <Notice text={t('homeLocationWarning')} actionTitle={t('homeFix')} onAction={() => router.push('/settings')} />
        ) : null}

        {zones.length > 0 ? (
          <View style={{ marginBottom: 6 }}>
            <PlaceMap
              dark={isDark()}
              height={210}
              me={me}
              places={zones.map((z) => ({ id: z.id, lat: z.latitude, lng: z.longitude, radius: z.radius, color: KIND_STYLE[z.kind].color, label: z.name, dim: !z.enabled, shape: z.shape }))}
              onSelectPlace={(id) => router.push({ pathname: '/zone/[id]', params: { id } })}
              onTouching={setMapTouch}
            />
            {lastText ? (
              <Pressable onPress={() => router.push('/log')} accessibilityRole="button" style={[s.row, { marginTop: 10, paddingHorizontal: 4 }]}>
                <Icon name="pulse" size={16} color={colors.muted} />
                <Text style={[type.small, { marginStart: 6, flex: 1 }]} numberOfLines={1}>
                  {t('homeLastEvent', { event: lastText })}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {zones.length > 0 ? <SectionLabel>{t('homeTitle')}</SectionLabel> : null}
        {zones.map((z) => (
          <PlaceCard key={z.id} zone={z} />
        ))}

        {zones.length === 0 ? (
          <View style={[s.card, { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24 }]}>
            <Badge icon="map" color={colors.primary} soft={colors.primarySoft} size={64} />
            <Text style={[type.title, { marginTop: 14 }]}>{t('homeEmptyTitle')}</Text>
            <Text style={[type.small, { textAlign: 'center', marginTop: 6, fontSize: 14, lineHeight: 20 }]}>{t('homeEmptyText')}</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={{ position: 'absolute', left: 18, right: 18, bottom: insets.bottom + 16 }}>
        <Button variant="accent" icon="add" title={t('homeAddPlace')} onPress={() => router.push({ pathname: '/zone/[id]', params: { id: 'new' } })} />
      </View>
    </View>
  );
}
