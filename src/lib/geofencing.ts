import * as Location from 'expo-location';
import { Platform } from 'react-native';
import Storage from 'expo-sqlite/kv-store';
import { getZones } from './storage';
import type { Zone } from './types';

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

export function distanceMeters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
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

/**
 * Registers the enabled zones with the OS. Call after any zone change and at app start.
 * Returns a warning string if something limits the setup.
 */
export async function syncGeofences(): Promise<string | null> {
  const zones = getZones().filter(isActive);
  const perms = await getLocationPermissions();
  const running = await Location.hasStartedGeofencingAsync(GEOFENCE_TASK).catch(() => false);

  if (zones.length === 0 || !perms.background) {
    if (running) await Location.stopGeofencingAsync(GEOFENCE_TASK);
    return perms.background || zones.length === 0 ? null : 'Allow location "Always" so zones work in the background.';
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
      }
    }
  }

  let warning: string | null = null;
  let list = zones;
  if (Platform.OS === 'ios' && zones.length > IOS_MAX_REGIONS) {
    list = zones.slice(0, IOS_MAX_REGIONS);
    warning = `iPhone can watch at most ${IOS_MAX_REGIONS} zones at once. Only the first ${IOS_MAX_REGIONS} are active.`;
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
  return warning;
}
