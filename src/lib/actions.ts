import { Platform } from 'react-native';
import { canSendSmsDirectly, sendSmsDirectly } from '../../modules/device-actions/src';
import { fillTemplate } from './conditions';
import { sendGmail } from './gmail';
import { showNotification } from './notifications';
import type { Action, ActionResult, TriggerKind } from './types';

export type RunContext = {
  zone: string;
  trigger: TriggerKind;
  logId: string;
  resultIndex: number;
};

function digitsOnly(phone: string) {
  return phone.replace(/[^\d]/g, '');
}

export function whatsappUrl(phone: string, text: string) {
  return `https://wa.me/${digitsOnly(phone)}?text=${encodeURIComponent(text)}`;
}

export function describeAction(a: Action): string {
  switch (a.type) {
    case 'email':
      return `Email ${a.to}`;
    case 'sms':
      return `SMS ${a.to}`;
    case 'whatsapp':
      return `WhatsApp ${a.phone}`;
    case 'reminder':
      return `Reminder: ${a.text}`;
    case 'openApp':
      return `Open ${a.appName}`;
  }
}

/**
 * Runs one action. Fully automatic where the phone allows it; otherwise it
 * posts a notification that finishes the action with one tap.
 */
export async function runAction(a: Action, ctx: RunContext): Promise<ActionResult> {
  const fill = (t: string) => fillTemplate(t, ctx);
  const label = describeAction(a);
  const where = ctx.trigger === 'enter' ? `Arrived at ${ctx.zone}` : `Left ${ctx.zone}`;
  const tapData = (tap: Parameters<typeof showNotification>[2]) => ({ ...tap, logId: ctx.logId, resultIndex: ctx.resultIndex });

  try {
    switch (a.type) {
      case 'email': {
        await sendGmail(a.to, fill(a.subject), fill(a.body));
        return { type: a.type, label, status: 'sent' };
      }
      case 'sms': {
        const body = fill(a.body);
        if (Platform.OS === 'android' && canSendSmsDirectly()) {
          await sendSmsDirectly(a.to, body);
          return { type: a.type, label, status: 'sent' };
        }
        // iPhone: Apple doesn't allow apps to send SMS silently.
        await showNotification(`${where}: text ${a.to}`, `Tap to send: "${body}"`, tapData({ tap: { kind: 'smsCompose', to: a.to, body } }));
        return { type: a.type, label, status: 'waiting_tap' };
      }
      case 'whatsapp': {
        const body = fill(a.body);
        // WhatsApp has no automatic sending for personal accounts.
        await showNotification(
          `${where}: WhatsApp ${a.phone}`,
          `Tap to send: "${body}"`,
          tapData({ tap: { kind: 'openUrl', url: whatsappUrl(a.phone, body) } }),
        );
        return { type: a.type, label, status: 'waiting_tap' };
      }
      case 'reminder': {
        await showNotification(`⏰ ${where}`, fill(a.text));
        return { type: a.type, label, status: 'sent' };
      }
      case 'openApp': {
        // Phones block apps from opening other apps from the background.
        await showNotification(
          `${where}`,
          `Tap to open ${a.appName}`,
          tapData({ tap: { kind: 'openApp', androidPackage: a.androidPackage, url: a.url } }),
        );
        return { type: a.type, label, status: 'waiting_tap' };
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // Let the user know something didn't go out.
    await showNotification(`⚠️ ${where}: ${label} failed`, msg).catch(() => {});
    return { type: a.type, label, status: 'failed', detail: msg };
  }
}

