export type TriggerKind = 'enter' | 'exit';

export type EmailAction = { id: string; type: 'email'; to: string; subject: string; body: string };
export type SmsAction = { id: string; type: 'sms'; to: string; body: string };
export type WhatsAppAction = { id: string; type: 'whatsapp'; phone: string; body: string };
export type ReminderAction = { id: string; type: 'reminder'; text: string };
export type OpenAppAction = {
  id: string;
  type: 'openApp';
  appName: string;
  /** Android: package name, e.g. com.spotify.music */
  androidPackage?: string;
  /** iOS (and fallback): URL to open, e.g. spotify:// */
  url?: string;
};

export type Action = EmailAction | SmsAction | WhatsAppAction | ReminderAction | OpenAppAction;
export type ActionType = Action['type'];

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

export type Zone = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  /** meters */
  radius: number;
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
  tap?: import('./notifications').TapAction;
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

export const ACTION_LABELS: Record<ActionType, string> = {
  email: 'Email (Gmail)',
  sms: 'SMS',
  whatsapp: 'WhatsApp',
  reminder: 'Reminder',
  openApp: 'Open app',
};

export const ACTION_ICONS: Record<ActionType, string> = {
  email: '📧',
  sms: '💬',
  whatsapp: '🟢',
  reminder: '⏰',
  openApp: '📱',
};
