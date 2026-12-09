import { Platform } from 'react-native';
import { canSendSmsDirectly, sendSmsDirectly } from '../../modules/device-actions/src';
import { fillTemplate } from './conditions';
import { sendGmail } from './gmail';
import { performTap, showNotification, TapAction } from './notifications';
import type { Action, ActionResult, TriggerKind } from './types';

export type RunContext = {
  zone: string;
  trigger: TriggerKind;
  logId: string;
  resultIndex: number;
  /**
   * The app is open (e.g. the "Test" button): do one-tap actions right away
   * instead of posting a notification. Only the first one can run directly,
   * because after it the other app is in front.
   */
  interactive?: { used: boolean };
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
  // One-tap actions: run now if the app is open, otherwise notify and wait for a tap.
  const needsTap = async (title: string, body: string, tap: TapAction): Promise<ActionResult> => {
    if (ctx.interactive && !ctx.interactive.used) {
      ctx.interactive.used = true;
      await performTap(tap);
      return { type: a.type, label, status: 'sent', detail: 'Opened directly (app was open)' };
    }
    await showNotification(title, body, { tap, logId: ctx.logId, resultIndex: ctx.resultIndex });
    return { type: a.type, label, status: 'waiting_tap', tap };
  };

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
        return needsTap(`${where}: text ${a.to}`, `Tap to send: "${body}"`, { kind: 'smsCompose', to: a.to, body });
      }
      case 'whatsapp': {
        const body = fill(a.body);
        // WhatsApp has no automatic sending for personal accounts.
        return needsTap(`${where}: WhatsApp ${a.phone}`, `Tap to send: "${body}"`, { kind: 'openUrl', url: whatsappUrl(a.phone, body) });
      }
      case 'reminder': {
        await showNotification(`⏰ ${where}`, fill(a.text));
        return { type: a.type, label, status: 'sent' };
      }
      case 'openApp': {
        // Phones block apps from opening other apps from the background.
        return needsTap(where, `Tap to open ${a.appName}`, { kind: 'openApp', androidPackage: a.androidPackage, url: a.url });
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // Let the user know something didn't go out.
    await showNotification(`⚠️ ${where}: ${label} failed`, msg).catch(() => {});
    return { type: a.type, label, status: 'failed', detail: msg };
  }
}

