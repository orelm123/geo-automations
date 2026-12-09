import { newId, emptyRule } from './storage';
import type { Rule, ZoneKind } from './types';
import { t, TranslationKey } from '../i18n';

export type Template = {
  key: string;
  title: TranslationKey;
  desc: TranslationKey;
  icon: string;
  kind: ZoneKind;
  name: TranslationKey;
  build: () => { onEnter: Rule; onExit: Rule };
};

const rule = (patch: Partial<Rule> = {}): Rule => ({ ...emptyRule(), ...patch });

/** Ready-made starting points for a new place. People are added by the user. */
export const TEMPLATES: Template[] = [
  {
    key: 'home',
    title: 'tplComingHome',
    desc: 'tplComingHomeDesc',
    icon: 'home',
    kind: 'home',
    name: 'kind_home',
    build: () => ({
      onEnter: rule({
        actions: [
          { id: newId(), type: 'whatsapp', to: [], body: t('tplComingHomeMsg') },
          { id: newId(), type: 'reminder', text: t('tplComingHomeReminder') },
        ],
        conditions: { days: [], oncePerDay: true, startTime: '16:00', endTime: '23:00' },
      }),
      onExit: rule({ enabled: false }),
    }),
  },
  {
    key: 'leaving',
    title: 'tplLeavingHome',
    desc: 'tplLeavingHomeDesc',
    icon: 'walk',
    kind: 'home',
    name: 'kind_home',
    build: () => ({
      onEnter: rule({ enabled: false }),
      onExit: rule({
        actions: [{ id: newId(), type: 'reminder', text: t('tplLeavingHomeReminder') }],
        conditions: { days: [], oncePerDay: false, startTime: '06:00', endTime: '11:00' },
      }),
    }),
  },
  {
    key: 'work',
    title: 'tplWork',
    desc: 'tplWorkDesc',
    icon: 'briefcase',
    kind: 'work',
    name: 'kind_work',
    build: () => ({
      onEnter: rule({ enabled: false }),
      onExit: rule({
        actions: [{ id: newId(), type: 'whatsapp', to: [], body: t('tplWorkMsg') }],
        conditions: { days: [0, 1, 2, 3, 4], oncePerDay: true },
      }),
    }),
  },
  {
    key: 'gym',
    title: 'tplGym',
    desc: 'tplGymDesc',
    icon: 'barbell',
    kind: 'gym',
    name: 'kind_gym',
    build: () => ({
      onEnter: rule({
        actions: [{ id: newId(), type: 'openApp', appName: 'Spotify', url: 'spotify://', androidPackage: 'com.spotify.music' }],
      }),
      onExit: rule({ enabled: false }),
    }),
  },
];
