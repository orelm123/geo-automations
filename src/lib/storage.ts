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

export type AppSettings = { paused: boolean; onboarded: boolean };
const SETTINGS_KEY = 'settings.v1';

export function getSettings(): AppSettings {
  return { paused: false, onboarded: false, ...readJson<Partial<AppSettings>>(SETTINGS_KEY, {}) };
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
