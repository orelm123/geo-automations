import type { Conditions, TriggerKind } from './types';
import { getLastRunDate } from './storage';
import { dayName, t } from '../i18n';

export function localDateString(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function minutesOf(time: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** A time window is valid when both ends parse and they differ. */
export function isValidWindow(c: Conditions): boolean {
  if (c.startTime == null || c.endTime == null) return true;
  const s = minutesOf(c.startTime);
  const e = minutesOf(c.endTime);
  return s != null && e != null && s !== e;
}

/** Returns null if the rule may run now, otherwise a human-readable reason. */
export function checkConditions(c: Conditions, zoneId: string, trigger: string, now = new Date()): string | null {
  if (c.days.length > 0 && c.days.length < 7 && !c.days.includes(now.getDay())) {
    return t('skipDay');
  }
  if (c.startTime && c.endTime) {
    const s = minutesOf(c.startTime);
    const e = minutesOf(c.endTime);
    if (s != null && e != null && s !== e) {
      const n = now.getHours() * 60 + now.getMinutes();
      const inside = s < e ? n >= s && n < e : n >= s || n < e; // window may cross midnight
      if (!inside) return t('skipHours', { from: c.startTime, to: c.endTime });
    }
  }
  if (c.oncePerDay && getLastRunDate(zoneId, trigger) === localDateString(now)) {
    return t('skipOnce');
  }
  return null;
}

export function describeDays(days: number[]): string {
  if (days.length === 0 || days.length === 7) return t('ruleEveryDay');
  const key = [...days].sort().join(',');
  if (key === '0,1,2,3,4') return t('ruleWeekdays');
  if (key === '1,2,3,4,5') return t('ruleWeekdaysMonFri');
  return [...days].sort().map(dayName).join(' ');
}

export function describeConditions(c: Conditions): string {
  const parts: string[] = [];
  if (c.days.length > 0 && c.days.length < 7) parts.push(describeDays(c.days));
  if (c.startTime && c.endTime) parts.push(`${c.startTime}–${c.endTime}`);
  if (c.oncePerDay) parts.push(t('ruleOnceShort'));
  return parts.length ? parts.join(' · ') : t('ruleAnyTime');
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? '';
}

/** Fills {zone}, {time}, {date}, {event} and {name} in message text. */
export function fillTemplate(
  text: string,
  ctx: { zone: string; trigger: TriggerKind; name?: string },
  now = new Date(),
): string {
  const name = ctx.name ? firstName(ctx.name) : '';
  return text
    .replace(/\{zone\}/gi, ctx.zone)
    .replace(/\{time\}/gi, hhmm(now))
    .replace(/\{date\}/gi, now.toLocaleDateString())
    .replace(/\{event\}/gi, ctx.trigger === 'enter' ? t('eventArrived') : t('eventLeft'))
    .replace(/\{name\}/gi, name)
    // Tidy up if {name} was empty, e.g. "Hi , I..." -> "Hi, I..."
    .replace(/[ \t]+([,،!.])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
