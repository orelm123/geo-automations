import * as Notifications from 'expo-notifications';
import { clearUserData } from './storage';
import { clearZoneStates, syncGeofences } from './geofencing';
import { disconnectGmail, getConnectedGmail, isGmailConfigured } from './gmail';

/**
 * "Delete all my data": removes every place, action, chosen person and log
 * entry from the phone, stops location monitoring and disconnects Gmail.
 */
/** Returns false if Gmail was signed out on the phone but Google couldn't be reached to remove access. */
export async function deleteAllUserData(): Promise<boolean> {
  clearUserData();
  clearZoneStates();
  // No places left, so this stops geofencing and the drawn-place GPS watch.
  await syncGeofences().catch(() => {});
  await Notifications.dismissAllNotificationsAsync().catch(() => {});
  if (isGmailConfigured()) {
    const connected = await getConnectedGmail().catch(() => null);
    if (connected) return disconnectGmail().catch(() => false);
  }
  return true;
}
