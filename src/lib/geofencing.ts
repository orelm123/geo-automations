import * as Location from 'expo-location';
import { Platform } from 'react-native';
import Storage from 'expo-sqlite/kv-store';
import { getSettings, getZones } from './storage';
import { distanceMeters, pointInShape } from './shape';
import { t } from '../i18n';
import type { Zone } from './types';

export { distanceMeters };

export const GEOFENCE_TASK = 'geo-automations-geofence';
const STATE_KEY = 'regionState.v1';
const IOS_MAX_REGIONS = 20;
/** Phones aren't precise below ~100 m; smaller zones trigger unreliably. */
export const MIN_RADIUS = 100;

type RegionState = Record<string, 'inside' | 'outside'>;

export function getRegionStates(): RegionState {
  try {
    return JSON.parse(Storage.getItemSync(STATE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

export function setRegionState(zoneId: string, state: 'inside' | 'outside') {
  const all = getRegionStates();
  all[zoneId] = state;
  Storage.setItemSync(STATE_KEY, JSON.stringify(all));
}


export const SHAPE_WATCH_TASK = 'geo-automations-shape-watch';
const SHAPE_STATE_KEY = 'shapeState.v1';

export function getShapeStates(): RegionState {
  try {
    return JSON.parse(Storage.getItemSync(SHAPE_STATE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

export function setShapeState(zoneId: string, state: 'inside' | 'outside') {
  const all = getShapeStates();
  all[zoneId] = state;
  Storage.setItemSync(SHAPE_STATE_KEY, JSON.stringify(all));
}

/** Forget inside/outside state for every place (used by "Delete all my data"). */
export function clearZoneStates() {
  Storage.removeItemSync(STATE_KEY);
  Storage.removeItemSync(SHAPE_STATE_KEY);
}

/** Forget what we knew about a place (after it was moved or redrawn), so it's measured again. */
export function resetZoneState(zoneId: string) {
  const r = getRegionStates();
  delete r[zoneId];
  Storage.setItemSync(STATE_KEY, JSON.stringify(r));
  const sh = getShapeStates();
  delete sh[zoneId];
  Storage.setItemSync(SHAPE_STATE_KEY, JSON.stringify(sh));
}

export function isInsideZone(coords: { latitude: number; longitude: number }, z: Zone): boolean {
  if (z.shape && z.shape.length >= 3) return pointInShape({ lat: coords.latitude, lng: coords.longitude }, z.shape);
  return distanceMeters(coords, z) <= z.radius;
}

/** Drawn places whose surrounding circle we're inside: their exact border needs GPS checks. */
export function shapeZonesNearby(): Zone[] {
  const states = getRegionStates();
  return getZones().filter((z) => isActive(z) && z.shape && z.shape.length >= 3 && states[z.id] === 'inside');
}

/**
 * Turns GPS tracking on while you're near a drawn place (inside its circle) and
 * off again when you're not, so the exact border can be detected without
 * draining the battery the rest of the time.
 */
export async function updateShapeWatch() {
  const need = !getSettings().paused && shapeZonesNearby().length > 0;
  const running = await Location.hasStartedLocationUpdatesAsync(SHAPE_WATCH_TASK).catch(() => false);
  if (need && !running) {
    await Location.startLocationUpdatesAsync(SHAPE_WATCH_TASK, {
      accuracy: Location.Accuracy.High,
      distanceInterval: 15,
      timeInterval: 15_000,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: false,
      foregroundService: {
        notificationTitle: t('shapeWatchTitle'),
        notificationBody: t('shapeWatchBody'),
        notificationColor: '#1E4D40',
      },
    });
  } else if (!need && running) {
    await Location.stopLocationUpdatesAsync(SHAPE_WATCH_TASK);
  }
}

function isActive(z: Zone) {
  return (
    z.enabled &&
    ((z.onEnter.enabled && z.onEnter.actions.length > 0) || (z.onExit.enabled && z.onExit.actions.length > 0))
  );
}

export type PermissionState = {
  foreground: boolean;
  background: boolean;
};

export async function getLocationPermissions(): Promise<PermissionState> {
  const fg = await Location.getForegroundPermissionsAsync();
  const bg = await Location.getBackgroundPermissionsAsync();
  return { foreground: fg.granted, background: bg.granted };
}

export async function requestLocationPermissions(): Promise<PermissionState> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) return { foreground: false, background: false };
  const bg = await Location.requestBackgroundPermissionsAsync();
  return { foreground: true, background: bg.granted };
}

export type SyncResult = 'ok' | 'iosLimit' | 'noPermission';

/**
 * Registers the enabled places with the phone. Call after any change and at app start.
 */
export async function syncGeofences(): Promise<SyncResult> {
  const zones = getSettings().paused ? [] : getZones().filter(isActive);
  const perms = await getLocationPermissions();
  const running = await Location.hasStartedGeofencingAsync(GEOFENCE_TASK).catch(() => false);

  if (zones.length === 0 || !perms.background) {
    if (running) await Location.stopGeofencingAsync(GEOFENCE_TASK);
    await updateShapeWatch().catch(() => {});
    return zones.length > 0 && !perms.background ? 'noPermission' : 'ok';
  }

  // Record whether we're already inside each new zone, so registering a zone
  // while standing in it doesn't fire a fake "arrive" event.
  const states = getRegionStates();
  const unknown = zones.filter((z) => !states[z.id]);
  if (unknown.length > 0) {
    const pos =
      (await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 }).catch(() => null)) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null));
    if (pos) {
      for (const z of unknown) {
        setRegionState(z.id, distanceMeters(pos.coords, z) <= z.radius ? 'inside' : 'outside');
        if (z.shape) setShapeState(z.id, isInsideZone(pos.coords, z) ? 'inside' : 'outside');
      }
    }
  }

  let result: SyncResult = 'ok';
  let list = zones;
  if (Platform.OS === 'ios' && zones.length > IOS_MAX_REGIONS) {
    list = zones.slice(0, IOS_MAX_REGIONS);
    result = 'iosLimit';
  }

  await Location.startGeofencingAsync(
    GEOFENCE_TASK,
    list.map((z) => ({
      identifier: z.id,
      latitude: z.latitude,
      longitude: z.longitude,
      radius: Math.max(MIN_RADIUS, z.radius),
      notifyOnEnter: true, // always track both, so inside/outside state stays correct
      notifyOnExit: true,
    })),
  );
  await updateShapeWatch().catch(() => {});
  return result;
}
