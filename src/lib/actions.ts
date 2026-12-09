import { Platform } from 'react-native';
import { canSendSmsDirectly, sendSmsDirectly } from '../../modules/device-actions/src';
import { fillTemplate } from './conditions';
import { sendGmail } from './gmail';
import { performTap, showNotification, TapAction } from './notifications';
import { toInternational } from './phone';
import type { Action, ActionResult, ActionType, Recipient, TriggerKind } from './types';
import { t, TranslationKey } from '../i18n';

export type RunContext = {
  zone: string;
  trigger: TriggerKind;
  logId: string;
  /** Index in the log entry where this action's results start. */
  baseIndex: number;
  /**
   * The app is open (the "Test now" button): do the first one-tap action right
   * away instead of posting a notification. Only the first one, because after
   * it the other app is in front.
   */
  interactive?: { used: boolean };
};

export function recipientLabel(r: Recipient): string {
  return r.name.trim() || r.value;
}

export function whoLabel(list: Recipient[]): string {
  if (list.length === 0) return '…';
  if (list.length <= 2) return list.map(recipientLabel).join(', ');
  return `${recipientLabel(list[0])}, ${recipientLabel(list[1])} +${list.length - 2}`;
}

export function whatsappUrl(phone: string, text: string) {
  return `https://wa.me/${toInternational(phone)}?text=${encodeURIComponent(text)}`;
}

export function actionTypeName(type: ActionType): string {
  return t(`action_${type}` as TranslationKey);
}

export function describeAction(a: Action): string {
  switch (a.type) {
    case 'email':
      return t('actionSummaryEmail', { who: whoLabel(a.to) });
    case 'sms':
      return t('actionSummarySms', { who: whoLabel(a.to) });
    case 'whatsapp':
      return t('actionSummaryWhatsapp', { who: whoLabel(a.to) });
    case 'reminder':
      return t('actionSummaryReminder', { text: a.text });
    case 'openApp':
      return t('actionSummaryOpen', { app: a.appName });
  }
}

function errorText(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Runs one action and returns one result per recipient (or one result for
 * actions without recipients). Fully automatic where the phone allows it;
 * otherwise it posts a notification that finishes the action with one tap.
 */
export async function runAction(a: Action, ctx: RunContext): Promise<ActionResult[]> {
  const where = ctx.trigger === 'enter' ? t('notifArrived', { zone: ctx.zone }) : t('notifLeft', { zone: ctx.zone });
  const fill = (text: string, name?: string) => fillTemplate(text, { zone: ctx.zone, trigger: ctx.trigger, name });
  const results: ActionResult[] = [];

  const oneTap = async (label: string, body: string, tap: TapAction) => {
    const index = ctx.baseIndex + results.length;
    try {
      if (ctx.interactive && !ctx.interactive.used) {
        ctx.interactive.used = true;
        await performTap(tap);
        results.push({ type: a.type, label, status: 'sent', detail: t('logOpenedDirect') });
        return;
      }
      await showNotification(where, body, { tap, logId: ctx.logId, resultIndex: index });
      results.push({ type: a.type, label, status: 'waiting_tap', tap });
    } catch (e) {
      results.push({ type: a.type, label, status: 'failed', detail: errorText(e), tap });
    }
  };

  switch (a.type) {
    case 'email': {
      for (const r of a.to) {
        const label = t('actionSummaryEmail', { who: recipientLabel(r) });
        try {
          await sendGmail(r.value, fill(a.subject, r.name), fill(a.body, r.name));
          results.push({ type: a.type, label, status: 'sent' });
        } catch (e) {
          results.push({ type: a.type, label, status: 'failed', detail: errorText(e) });
        }
      }
      break;
    }
    case 'sms': {
      const direct = Platform.OS === 'android' && canSendSmsDirectly();
      for (const r of a.to) {
        const label = t('actionSummarySms', { who: recipientLabel(r) });
        const body = fill(a.body, r.name);
        if (direct) {
          try {
            await sendSmsDirectly(r.value, body);
            results.push({ type: a.type, label, status: 'sent' });
          } catch (e) {
            results.push({ type: a.type, label, status: 'failed', detail: errorText(e) });
          }
        } else {
          // iPhone (or SMS not allowed): Apple doesn't let apps send SMS silently.
          await oneTap(label, t('notifTapToSend', { who: recipientLabel(r), text: body }), { kind: 'smsCompose', to: [r.value], body });
        }
      }
      break;
    }
    case 'whatsapp': {
      // WhatsApp has no automatic sending for personal accounts.
      for (const r of a.to) {
        const label = t('actionSummaryWhatsapp', { who: recipientLabel(r) });
        const body = fill(a.body, r.name);
        await oneTap(label, t('notifTapToSend', { who: recipientLabel(r), text: body }), { kind: 'openUrl', url: whatsappUrl(r.value, body) });
      }
      break;
    }
    case 'reminder': {
      const label = describeAction(a);
      try {
        await showNotification(where, fill(a.text));
        results.push({ type: a.type, label, status: 'sent' });
      } catch (e) {
        results.push({ type: a.type, label, status: 'failed', detail: errorText(e) });
      }
      break;
    }
    case 'openApp': {
      // Phones block apps from opening other apps from the background.
      await oneTap(describeAction(a), t('notifTapToOpen', { app: a.appName }), {
        kind: 'openApp',
        androidPackage: a.androidPackage,
        url: a.url,
      });
      break;
    }
  }

  // Let the user know when something didn't go out.
  const failed = results.filter((r) => r.status === 'failed');
  if (failed.length > 0) {
    await showNotification(t('notifFailed', { what: failed.map((f) => f.label).join(', ') }), failed[0].detail ?? '').catch(() => {});
  }
  return results;
}
