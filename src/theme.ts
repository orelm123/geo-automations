import { Platform } from 'react-native';
import type { ZoneKind } from './lib/types';

export const colors = {
  bg: '#F3F1EC',
  surface: '#FFFFFF',
  surfaceAlt: '#EBE7DF',
  ink: '#16181B',
  inkSoft: '#3C3F44',
  muted: '#7A756C',
  line: '#E3DED4',
  primary: '#1E4D40',
  primarySoft: '#DCE8E2',
  accent: '#E8704A',
  accentSoft: '#FBE3D9',
  arrive: '#1F8A68',
  arriveSoft: '#DDF1E8',
  leave: '#C2562E',
  leaveSoft: '#F8E1D6',
  danger: '#C23A2E',
  dangerSoft: '#F8DEDA',
  warning: '#B7791F',
  warningSoft: '#FBEFD5',
  white: '#FFFFFF',
};

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 };

export const shadow = Platform.select({
  ios: { shadowColor: '#2B2410', shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  default: { elevation: 2 },
});

export const type = {
  display: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -0.6, color: colors.ink },
  title: { fontSize: 18, fontWeight: '700' as const, letterSpacing: -0.2, color: colors.ink },
  body: { fontSize: 15, color: colors.ink },
  small: { fontSize: 13, color: colors.muted },
  label: { fontSize: 12, fontWeight: '700' as const, letterSpacing: 0.8, color: colors.muted, textTransform: 'uppercase' as const },
};

export const KIND_STYLE: Record<ZoneKind, { icon: string; color: string; soft: string }> = {
  home: { icon: 'home', color: '#1E4D40', soft: '#DCE8E2' },
  work: { icon: 'briefcase', color: '#3B4BA8', soft: '#E0E3F6' },
  gym: { icon: 'barbell', color: '#C2562E', soft: '#F8E1D6' },
  school: { icon: 'school', color: '#8A4FB0', soft: '#EEE2F6' },
  shop: { icon: 'cart', color: '#B7791F', soft: '#FBEFD5' },
  family: { icon: 'people', color: '#B03A6A', soft: '#F6DEE8' },
  other: { icon: 'location', color: '#4A5560', soft: '#E3E7EA' },
};
