import type { TapAction } from './notifications';

export type TriggerKind = 'enter' | 'exit';

/** A person to send to: name from contacts (or typed), value = phone or email. */
export type Recipient = { name: string; value: string };

export type EmailAction = { id: string; type: 'email'; to: Recipient[]; subject: string; body: string };
export type SmsAction = { id: string; type: 'sms'; to: Recipient[]; body: string };
export type WhatsAppAction = { id: string; type: 'whatsapp'; to: Recipient[]; body: string };
export type ReminderAction = { id: string; type: 'reminder'; text: string };
export type OpenAppAction = {
  id: string;
  type: 'openApp';
  appName: string;
  /** Android: package name, e.g. com.spotify.music */
  androidPackage?: string;
  /** iPhone (and fallback): link that opens the app, e.g. spotify:// */
  url?: string;
};

export type Action = EmailAction | SmsAction | WhatsAppAction | ReminderAction | OpenAppAction;
export type ActionType = Action['type'];
export const ACTION_TYPES: ActionType[] = ['email', 'sms', 'whatsapp', 'reminder', 'openApp'];

export type Conditions = {
  /** 0 = Sunday ... 6 = Saturday. Empty means every day. */
  days: number[];
  /** "HH:MM" 24h. Both set = only run inside the window (can cross midnight). */
  startTime?: string;
  endTime?: string;
  oncePerDay: boolean;
};

export type Rule = {
  enabled: boolean;
  actions: Action[];
  conditions: Conditions;
};

export type ZoneKind = 'home' | 'work' | 'gym' | 'school' | 'shop' | 'family' | 'other';
export const ZONE_KINDS: ZoneKind[] = ['home', 'work', 'gym', 'school', 'shop', 'family', 'other'];

export type Zone = {
  id: string;
  name: string;
  kind: ZoneKind;
  /** Street address shown to the user (coordinates stay internal). */
  address?: string;
  latitude: number;
  longitude: number;
  /** meters. For a drawn place: the circle around the drawing that the phone watches. */
  radius: number;
  /** Outline drawn by hand on the map. When set, the place is this shape, not a circle. */
  shape?: { lat: number; lng: number }[];
  enabled: boolean;
  onEnter: Rule;
  onExit: Rule;
};

export type ActionStatus = 'sent' | 'waiting_tap' | 'failed' | 'skipped';

export type ActionResult = {
  type: ActionType;
  label: string;
  status: ActionStatus;
  detail?: string;
  /** For "waiting_tap": what tapping does (lets the log finish it too). */
  tap?: TapAction;
};

export type LogEntry = {
  id: string;
  time: number;
  zoneId: string;
  zoneName: string;
  trigger: TriggerKind;
  /** Set when the whole rule didn't run (conditions not met). */
  skippedReason?: string;
  results: ActionResult[];
};

export const ACTION_ICONS: Record<ActionType, string> = {
  email: 'mail',
  sms: 'chatbubble-ellipses',
  whatsapp: 'logo-whatsapp',
  reminder: 'alarm',
  openApp: 'apps',
};
