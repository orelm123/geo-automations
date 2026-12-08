import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export type LaunchableApp = { label: string; packageName: string };

type DeviceActionsNative = {
  canSendSms(): boolean;
  sendSms(phoneNumber: string, message: string): Promise<boolean>;
  getLaunchableApps(): Promise<LaunchableApp[]>;
};

// Android only. On iOS (or Expo Go) this is null and callers fall back.
const native =
  Platform.OS === 'android' ? requireOptionalNativeModule<DeviceActionsNative>('DeviceActions') : null;

export const isAvailable = native != null;

export function canSendSmsDirectly(): boolean {
  return native?.canSendSms() ?? false;
}

export async function sendSmsDirectly(phoneNumber: string, message: string): Promise<void> {
  if (!native) throw new Error('Direct SMS is only available on Android');
  await native.sendSms(phoneNumber, message);
}

export async function getLaunchableApps(): Promise<LaunchableApp[]> {
  return native ? native.getLaunchableApps() : [];
}
