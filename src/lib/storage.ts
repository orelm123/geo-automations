import Storage from 'expo-sqlite/kv-store';
import type { Action, LogEntry, Recipient, Rule, Zone } from './types';

// Everything is stored on the phone in a small SQLite key-value store.
// It is readable both from the UI and from the background geofence task.

const ZONES_KEY = 'zones.v1';
const LOG_KEY = 'log.v1';
const LAST_RUN_KEY = 'lastRun.v1';
const MAX_LOG = 300;

function readJson<T>(key: string, fallback: T): T {
  const raw = Storage.getItemSync(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  Storage.setItemSync(key, JSON.stringify(value));
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function emptyRule(): Rule {
  return { enabled: true, actions: [], conditions: { days: [], oncePerDay: false } };
}

// --- Migration from the first version (single phone/email strings, no kind) ---

function toRecipients(value: unknown): Recipient[] {
  if (Array.isArray(value)) return value as Recipient[];
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean)
      .map((v) => ({ name: '', value: v }));
  }
  return [];
}

function migrateAction(a: Action): Action {
  // Older saved data may have `to` as a string, or `phone` for WhatsApp.
  const raw = a as unknown as { to?: unknown; phone?: unknown };
  switch (a.type) {
    case 'email':
    case 'sms':
      return { ...a, to: toRecipients(raw.to) };
    case 'whatsapp': {
      const { phone, ...rest } = a as typeof a & { phone?: unknown };
      return { ...rest, to: toRecipients(raw.to ?? phone) };
    }
    default:
      return a;
  }
}

function migrateZone(z: Zone): Zone {
  return {
    ...z,
    kind: z.kind ?? 'other',
    onEnter: { ...z.onEnter, actions: z.onEnter.actions.map(migrateAction) },
    onExit: { ...z.onExit, actions: z.onExit.actions.map(migrateAction) },
  };
}

export function getZones(): Zone[] {
  return readJson<Zone[]>(ZONES_KEY, []).map(migrateZone);
}

export function getZone(id: string): Zone | undefined {
  return getZones().find((z) => z.id === id);
}

export function saveZone(zone: Zone) {
  const zones = getZones();
  const i = zones.findIndex((z) => z.id === zone.id);
  if (i >= 0) zones[i] = zone;
  else zones.push(zone);
  writeJson(ZONES_KEY, zones);
  notify();
}

export function deleteZone(id: string) {
  writeJson(
    ZONES_KEY,
    getZones().filter((z) => z.id !== id),
  );
  notify();
}

export function getLog(): LogEntry[] {
  return readJson<LogEntry[]>(LOG_KEY, []);
}

export function addLog(entry: LogEntry) {
  Storage.setItemSync(LOG_KEY, (prev) => {
    let list: LogEntry[] = [];
    try {
      list = prev ? (JSON.parse(prev) as LogEntry[]) : [];
    } catch {}
    return JSON.stringify([entry, ...list].slice(0, MAX_LOG));
  });
  notify();
}

export function updateLogResult(logId: string, index: number, patch: Partial<LogEntry['results'][number]>) {
  const list = getLog();
  const entry = list.find((e) => e.id === logId);
  if (!entry || !entry.results[index]) return;
  entry.results[index] = { ...entry.results[index], ...patch };
  writeJson(LOG_KEY, list);
  notify();
}

export function appendLogResults(logId: string, results: LogEntry['results']) {
  const list = getLog();
  const entry = list.find((e) => e.id === logId);
  if (!entry) return;
  entry.results = [...entry.results, ...results];
  writeJson(LOG_KEY, list);
  notify();
}

/**
 * Removes everything the user created: places, actions (with the people chosen
 * for them), the activity log and run bookkeeping. Language, appearance and
 * terms acceptance are kept so the app stays usable.
 */
export function clearUserData() {
  for (const key of [ZONES_KEY, LOG_KEY, LAST_RUN_KEY, RECENT_KEY, LAST_RUN_AT_KEY]) Storage.removeItemSync(key);
  notify();
}

export function clearLog() {
  writeJson(LOG_KEY, []);
  notify();
}

/** "Once per day" bookkeeping: key is zoneId:trigger, value is the local date (YYYY-MM-DD). */
export function getLastRunDate(zoneId: string, trigger: string): string | undefined {
  return readJson<Record<string, string>>(LAST_RUN_KEY, {})[`${zoneId}:${trigger}`];
}

export function setLastRunDate(zoneId: string, trigger: string, date: string) {
  const all = readJson<Record<string, string>>(LAST_RUN_KEY, {});
  all[`${zoneId}:${trigger}`] = date;
  writeJson(LAST_RUN_KEY, all);
}

// --- App settings ---

/** Bump when the terms text changes in a way people must accept again. */
export const TERMS_VERSION = 2;

/** termsAccepted holds the version of the terms the user accepted (0 = none). */
export type AppSettings = { paused: boolean; onboarded: boolean; termsAccepted: number };
const SETTINGS_KEY = 'settings.v1';

export function getSettings(): AppSettings {
  return { paused: false, onboarded: false, termsAccepted: 0, ...readJson<Partial<AppSettings>>(SETTINGS_KEY, {}) };
}

export function hasAcceptedTerms() {
  return getSettings().termsAccepted >= TERMS_VERSION;
}

// --- Duplicate guard ---
// Phones sometimes report the same arrival or departure twice within seconds
// (GPS jitter, the system restarting the app). Events for the same place and
// direction inside this window are treated as one.

const RECENT_KEY = 'recentEvents.v1';
const LAST_RUN_AT_KEY = 'lastRunAt.v1';
/** After a rule ran, the same place and direction won't send again for this long (stops border "flapping"). */
export const COOLDOWN_MS = 10 * 60 * 1000;

/** True if this place and direction already ran within the cooldown. */
export function inCooldown(zoneId: string, trigger: string, now = Date.now()): boolean {
  const last = readJson<Record<string, number>>(LAST_RUN_AT_KEY, {})[`${zoneId}:${trigger}`];
  return last != null && now - last >= 0 && now - last < COOLDOWN_MS;
}

export function markRun(zoneId: string, trigger: string, now = Date.now()) {
  const all = readJson<Record<string, number>>(LAST_RUN_AT_KEY, {});
  for (const k of Object.keys(all)) if (now - all[k] > COOLDOWN_MS) delete all[k];
  all[`${zoneId}:${trigger}`] = now;
  writeJson(LAST_RUN_AT_KEY, all);
}
const DUPLICATE_WINDOW_MS = 90 * 1000;

/** Records the event and returns false if the same one already happened moments ago. */
export function claimEvent(zoneId: string, trigger: string, now = Date.now()): boolean {
  const all = readJson<Record<string, number>>(RECENT_KEY, {});
  const key = `${zoneId}:${trigger}`;
  const last = all[key];
  if (last && now - last >= 0 && now - last < DUPLICATE_WINDOW_MS) return false;
  for (const k of Object.keys(all)) if (now - all[k] > DUPLICATE_WINDOW_MS) delete all[k];
  all[key] = now;
  writeJson(RECENT_KEY, all);
  return true;
}

export function updateSettings(patch: Partial<AppSettings>) {
  writeJson(SETTINGS_KEY, { ...getSettings(), ...patch });
  notify();
}

// Tiny change-subscription so screens refresh when data changes.
type Listener = () => void;
const listeners = new Set<Listener>();
export function subscribe(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
function notify() {
  listeners.forEach((l) => l());
}
