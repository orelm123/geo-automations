import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import {
  GEOFENCE_TASK,
  SHAPE_WATCH_TASK,
  distanceMeters,
  getRegionStates,
  getShapeStates,
  isInsideZone,
  setRegionState,
  setShapeState,
  updateShapeWatch,
} from './geofencing';
import { handleZoneEvent } from './engine';
import { setupNotificationChannel } from './notifications';
import { getZone, getZones } from './storage';

type GeofenceData = {
  eventType: Location.GeofencingEventType;
  region: Location.LocationRegion;
};

/** GPS fixes worse than this are ignored for drawn places (too fuzzy to trust). */
const MAX_ACCURACY = 60;

/**
 * Compares a GPS fix with every drawn place nearby and fires arrive/leave
 * when you cross its exact border.
 */
async function checkShapes(coords: { latitude: number; longitude: number; accuracy?: number | null }) {
  if (coords.accuracy != null && coords.accuracy > MAX_ACCURACY) return;
  const circles = getRegionStates();
  const shapes = getShapeStates();
  for (const z of getZones()) {
    if (!z.shape || z.shape.length < 3 || !z.enabled) continue;
    // Self-heal: clearly outside the watched circle means outside.
    if (circles[z.id] === 'inside' && distanceMeters(coords, z) > z.radius + 200) setRegionState(z.id, 'outside');
    if (circles[z.id] !== 'inside' && shapes[z.id] !== 'inside') continue;
    const now = isInsideZone(coords, z) ? 'inside' : 'outside';
    if (shapes[z.id] === now) continue;
    setShapeState(z.id, now);
    // First measurement for this drawn place: record it, don't treat it as a crossing.
    if (shapes[z.id] === undefined) continue;
    await setupNotificationChannel();
    await handleZoneEvent(z.id, now === 'inside' ? 'enter' : 'exit');
  }
}

// Runs when the phone crosses a place's circle, even if the app is closed.
TaskManager.defineTask<GeofenceData>(GEOFENCE_TASK, async (event) => {
  try {
    await onGeofence(event);
  } catch {
    // A background task that throws can be stopped by the system; never let it.
  }
});

async function onGeofence({ data, error }: TaskManager.TaskManagerTaskBody<GeofenceData>) {
  if (error || !data?.region?.identifier) return;
  const zoneId = data.region.identifier;
  const entering = data.eventType === Location.GeofencingEventType.Enter;
  const newState = entering ? 'inside' : 'outside';

  // Ignore repeats (e.g. iOS re-reporting "inside" at startup, or GPS jitter).
  const before = getRegionStates()[zoneId];
  if (before === newState) return;
  setRegionState(zoneId, newState);
  // Not known before: this is the phone's first report after the place was
  // registered (Android and iPhone both report the current state right away),
  // not a real crossing. Record it but don't send anything.
  if (before === undefined) {
    if (getZone(zoneId)?.shape) await updateShapeWatch().catch(() => {});
    return;
  }

  const zone = getZone(zoneId);
  if (zone?.shape && zone.shape.length >= 3) {
    // Drawn place: the circle is only "nearby". Leaving it means leaving the shape;
    // entering it starts GPS checks for the exact border.
    if (!entering && getShapeStates()[zoneId] === 'inside') {
      setShapeState(zoneId, 'outside');
      await setupNotificationChannel();
      await handleZoneEvent(zoneId, 'exit');
    }
    await updateShapeWatch().catch(() => {});
    if (entering) {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
      if (pos) await checkShapes(pos.coords);
    }
    return;
  }

  await setupNotificationChannel();
  await handleZoneEvent(zoneId, entering ? 'enter' : 'exit');
}

// Runs with each GPS fix while you're near a drawn place.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(SHAPE_WATCH_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  try {
    const last = data.locations[data.locations.length - 1];
    await checkShapes(last.coords);
  } catch {
    // Keep watching even if one check failed.
  }
  await updateShapeWatch().catch(() => {});
});
