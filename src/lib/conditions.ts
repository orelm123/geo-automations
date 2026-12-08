import type { Conditions } from './types';
import { getLastRunDate } from './storage';

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function localDateString(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function minutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function isValidTime(hhmm: string | undefined): boolean {
  return !hhmm || minutes(hhmm) != null;
}

/** Returns null if the rule may run now, otherwise a human-readable reason. */
export function checkConditions(
  c: Conditions,
  zoneId: string,
  trigger: string,
  now = new Date(),
): string | null {
  if (c.days.length > 0 && !c.days.includes(now.getDay())) {
    return `Not an active day (${DAY_NAMES[now.getDay()]})`;
  }
  if (c.startTime && c.endTime) {
    const s = minutes(c.startTime);
    const e = minutes(c.endTime);
    if (s != null && e != null) {
      const n = now.getHours() * 60 + now.getMinutes();
      const inside = s <= e ? n >= s && n <= e : n >= s || n <= e; // window may cross midnight
      if (!inside) return `Outside ${c.startTime}–${c.endTime}`;
    }
  }
  if (c.oncePerDay && getLastRunDate(zoneId, trigger) === localDateString(now)) {
    return 'Already ran today';
  }
  return null;
}

export function describeConditions(c: Conditions): string {
  const parts: string[] = [];
  if (c.days.length > 0 && c.days.length < 7) {
    const sorted = [...c.days].sort();
    parts.push(sorted.join(',') === '1,2,3,4,5' ? 'Weekdays' : sorted.join(',') === '0,6' ? 'Weekends' : sorted.map((d) => DAY_NAMES[d]).join(' '));
  }
  if (c.startTime && c.endTime) parts.push(`${c.startTime}–${c.endTime}`);
  if (c.oncePerDay) parts.push('once a day');
  return parts.length ? parts.join(' · ') : 'Any time';
}

/** Fills {zone}, {time}, {date} and {event} in message text. */
export function fillTemplate(text: string, ctx: { zone: string; trigger: string }, now = new Date()): string {
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return text
    .replace(/\{zone\}/gi, ctx.zone)
    .replace(/\{time\}/gi, time)
    .replace(/\{date\}/gi, now.toLocaleDateString())
    .replace(/\{event\}/gi, ctx.trigger === 'enter' ? 'arrived at' : 'left');
}
