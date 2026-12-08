import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import { GEOFENCE_TASK, getRegionStates, setRegionState } from './geofencing';
import { handleZoneEvent } from './engine';
import { setupNotificationChannel } from './notifications';

type GeofenceData = {
  eventType: Location.GeofencingEventType;
  region: Location.LocationRegion;
};

// Runs when the phone crosses a zone border, even if the app is closed.
TaskManager.defineTask<GeofenceData>(GEOFENCE_TASK, async ({ data, error }) => {
  if (error || !data?.region?.identifier) return;
  const zoneId = data.region.identifier;
  const entering = data.eventType === Location.GeofencingEventType.Enter;
  const newState = entering ? 'inside' : 'outside';

  // Ignore repeats (e.g. iOS re-reporting "inside" at startup, or GPS jitter).
  if (getRegionStates()[zoneId] === newState) return;
  setRegionState(zoneId, newState);

  await setupNotificationChannel();
  await handleZoneEvent(zoneId, entering ? 'enter' : 'exit');
});
