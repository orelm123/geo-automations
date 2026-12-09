import { Appearance, Platform } from 'react-native';
import { useSyncExternalStore } from 'react';
import Storage from 'expo-sqlite/kv-store';
import type { ZoneKind } from './lib/types';

// Two palettes with the same keys. `colors` is one shared object whose values
// are swapped when the theme changes, so `colors.primary` always reads the
// current one. Screens call useThemeVersion() so they re-render on a switch.

// Text colors were chosen for a contrast ratio of at least 4.5:1 against the
// backgrounds they sit on (WCAG 2.0 AA / Israeli Standard 5568). Use onColor()
// for text and icons placed on a colored background.
const light = {
  bg: '#F3F1EC',
  surface: '#FFFFFF',
  surfaceAlt: '#EBE7DF',
  ink: '#16181B',
  inkSoft: '#3C3F44',
  muted: '#68635B',
  line: '#E3DED4',
  primary: '#1E4D40',
  primarySoft: '#DCE8E2',
  accent: '#BF4F29',
  accentSoft: '#FBE3D9',
  arrive: '#17735A',
  arriveSoft: '#DDF1E8',
  leave: '#A54422',
  leaveSoft: '#F8E1D6',
  danger: '#B03429',
  dangerSoft: '#F8DEDA',
  warning: '#8A5A12',
  warningSoft: '#FBEFD5',
  white: '#FFFFFF',
  mapBg: '#EAE6DE',
};

const dark: typeof light = {
  bg: '#101214',
  surface: '#1A1D20',
  surfaceAlt: '#252A2E',
  ink: '#F1EFEA',
  inkSoft: '#CBC7BF',
  muted: '#8F8B83',
  line: '#30353A',
  primary: '#47AF8E',
  primarySoft: '#1C3A31',
  accent: '#E8704A',
  accentSoft: '#3D2418',
  arrive: '#4CC193',
  arriveSoft: '#173328',
  leave: '#F08A5D',
  leaveSoft: '#3A2219',
  danger: '#F0645A',
  dangerSoft: '#3A1C1A',
  warning: '#E3A944',
  warningSoft: '#3A2E15',
  white: '#FFFFFF',
  mapBg: '#1B1E21',
};

export type ThemePref = 'system' | 'light' | 'dark';
const PREF_KEY = 'themePref.v1';

export function getThemePref(): ThemePref {
  const v = Storage.getItemSync(PREF_KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
}

function wantDark(pref = getThemePref()) {
  return pref === 'dark' || (pref === 'system' && Appearance.getColorScheme() === 'dark');
}

let isDarkNow = wantDark();
let version = 0;
const listeners = new Set<() => void>();

export const colors = { ...(isDarkNow ? dark : light) };
export const radius = { sm: 10, md: 16, lg: 22, pill: 999 };

export const shadow = Platform.select({
  ios: { shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  default: { elevation: 2 },
});

function buildType() {
  return {
    display: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -0.6, color: colors.ink },
    title: { fontSize: 18, fontWeight: '700' as const, letterSpacing: -0.2, color: colors.ink },
    body: { fontSize: 15, color: colors.ink },
    small: { fontSize: 13, color: colors.muted },
    label: { fontSize: 12, fontWeight: '700' as const, letterSpacing: 0.8, color: colors.muted, textTransform: 'uppercase' as const },
  };
}
export const type = buildType();

const KIND_BASE: Record<ZoneKind, { icon: string; light: string; dark: string; soft: string }> = {
  home: { icon: 'home', light: '#1E4D40', dark: '#4CB89A', soft: '#DCE8E2' },
  work: { icon: 'briefcase', light: '#3B4BA8', dark: '#8794EA', soft: '#E0E3F6' },
  gym: { icon: 'barbell', light: '#C2562E', dark: '#F08A5D', soft: '#F8E1D6' },
  school: { icon: 'school', light: '#8A4FB0', dark: '#C08BE6', soft: '#EEE2F6' },
  shop: { icon: 'cart', light: '#B7791F', dark: '#E3A944', soft: '#FBEFD5' },
  family: { icon: 'people', light: '#B03A6A', dark: '#EC7FAA', soft: '#F6DEE8' },
  other: { icon: 'location', light: '#4A5560', dark: '#9AA6B2', soft: '#E3E7EA' },
};

function buildKinds() {
  const out = {} as Record<ZoneKind, { icon: string; color: string; soft: string }>;
  for (const [k, v] of Object.entries(KIND_BASE) as [ZoneKind, (typeof KIND_BASE)[ZoneKind]][]) {
    out[k] = { icon: v.icon, color: isDarkNow ? v.dark : v.light, soft: isDarkNow ? `${v.dark}26` : v.soft };
  }
  return out;
}
export const KIND_STYLE = buildKinds();

/** Callbacks that rebuild style objects made from `colors` (see ui.tsx). */
const rebuilders: (() => void)[] = [];
export function onThemeRebuild(fn: () => void) {
  rebuilders.push(fn);
}

function apply() {
  const next = wantDark();
  if (next === isDarkNow) return;
  isDarkNow = next;
  Object.assign(colors, next ? dark : light);
  Object.assign(type, buildType());
  Object.assign(KIND_STYLE, buildKinds());
  rebuilders.forEach((fn) => fn());
  version++;
  listeners.forEach((l) => l());
}

/** Makes the phone's own pop-ups and pickers follow the chosen theme too. */
function applyNativeScheme(pref: ThemePref) {
  try {
    Appearance.setColorScheme(pref === 'system' ? 'auto' : pref);
  } catch {
    // Older systems: the app's own colors still switch.
  }
}

export function setThemePref(pref: ThemePref) {
  Storage.setItemSync(PREF_KEY, pref);
  applyNativeScheme(pref);
  apply();
  version++;
  listeners.forEach((l) => l());
}

Appearance.addChangeListener(() => apply());
if (getThemePref() !== 'system') applyNativeScheme(getThemePref());

function luminance(hex: string) {
  const h = hex.replace('#', '').slice(0, 6);
  const ch = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** Contrast ratio between two #RRGGBB colors (1 to 21). */
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const DARK_INK = '#101214';

/** White or near-black, whichever reads better on the given background color. */
export function onColor(bg: string) {
  return contrast('#FFFFFF', bg) >= 4.5 || contrast('#FFFFFF', bg) >= contrast(DARK_INK, bg) ? '#FFFFFF' : DARK_INK;
}

export function isDark() {
  return isDarkNow;
}

/** Re-renders the calling component when the theme changes. */
export function useThemeVersion() {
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
