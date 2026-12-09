import { I18nManager } from 'react-native';
import { getLocales } from 'expo-localization';
import { reloadAppAsync } from 'expo';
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
const RTL_RELOAD_KEY = 'rtlReload.v1';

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

/** Saves the language and restarts the app so the layout direction can change. */
export async function setLanguage(lang: Language) {
  Storage.setItemSync(LANG_KEY, lang);
  current = lang;
  const rtl = isRTL(lang);
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  Storage.removeItemSync(RTL_RELOAD_KEY);
  await reloadAppAsync('Language changed');
}

/**
 * Makes sure the layout direction matches the language (for example after the
 * first launch on a Hebrew phone). Reloads at most once to avoid loops.
 */
export async function ensureLayoutDirection() {
  const rtl = isRTL();
  if (I18nManager.isRTL === rtl) {
    Storage.removeItemSync(RTL_RELOAD_KEY);
    return;
  }
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  if (Storage.getItemSync(RTL_RELOAD_KEY) === current) return; // already tried
  Storage.setItemSync(RTL_RELOAD_KEY, current);
  await reloadAppAsync('Layout direction');
}

export const dayName = (d: number) => t(`day${d}` as TranslationKey);
export type { TranslationKey };
