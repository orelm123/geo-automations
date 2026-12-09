import { I18nManager } from 'react-native';
import { useSyncExternalStore } from 'react';
import { getLocales } from 'expo-localization';
import Storage from 'expo-sqlite/kv-store';
import en, { TranslationKey } from './en';
import he from './he';
import ar from './ar';
import ru from './ru';
import es from './es';

export type Language = 'en' | 'he' | 'ar' | 'ru' | 'es';

export const LANGUAGES: { code: Language; name: string; rtl: boolean }[] = [
  { code: 'en', name: 'English', rtl: false },
  { code: 'he', name: 'עברית', rtl: true },
  { code: 'ar', name: 'العربية', rtl: true },
  { code: 'ru', name: 'Русский', rtl: false },
  { code: 'es', name: 'Español', rtl: false },
];

const DICTS: Record<Language, Record<TranslationKey, string>> = { en, he, ar, ru, es };
const LANG_KEY = 'language.v1';

function deviceLanguage(): Language {
  for (const l of getLocales()) {
    const code = (l.languageCode ?? '').toLowerCase();
    if (code === 'iw') return 'he';
    if (code in DICTS) return code as Language;
  }
  return 'en';
}

let current: Language = (() => {
  const saved = Storage.getItemSync(LANG_KEY);
  return saved && saved in DICTS ? (saved as Language) : deviceLanguage();
})();

export function getLanguage(): Language {
  return current;
}

export function isRTL(lang: Language = current): boolean {
  return LANGUAGES.find((l) => l.code === lang)?.rtl ?? false;
}

/** Translates a key. `{name}` placeholders are filled from params; others are left as is. */
export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  let s = DICTS[current][key] ?? en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  }
  return s;
}

let version = 0;
const listeners = new Set<() => void>();

/** Re-renders the calling component when the language changes. */
export function useLanguageVersion() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => version,
  );
}

/**
 * Right-to-left layout can only change when the app starts, so this sets it
 * for next time and says whether a restart is needed. (The app never restarts
 * itself: that could get stuck while connected to the development server.)
 */
export function needsRestartForDirection(): boolean {
  const rtl = isRTL();
  if (I18nManager.isRTL === rtl) return false;
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  return true;
}

/** Switches language right away. Returns true if the app must be reopened to flip the layout. */
export function setLanguage(lang: Language): boolean {
  Storage.setItemSync(LANG_KEY, lang);
  current = lang;
  version++;
  listeners.forEach((l) => l());
  return needsRestartForDirection();
}

export const dayName = (d: number) => t(`day${d}` as TranslationKey);
export type { TranslationKey };
