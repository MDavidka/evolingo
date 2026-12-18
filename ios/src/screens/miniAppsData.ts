import type React from 'react';
import { ArlenMailIcon, type ArlenIconProps } from '../components/ArlenIcons';

export const MINI_APPS_STORAGE_KEY = 'evolingo_miniapps_v1';
export const MINI_APP_DATA_STORAGE_KEY = 'evolingo_arlen_mail_v1';

/** The mini-app list ships one app at a time: the first verified Arlen app. */
export type MiniAppId = 'arlen-mail';

export type MiniAppCategory = 'All' | 'Communication';

export interface MiniAppDef {
  id: MiniAppId;
  name: string;
  shortName: string;
  category: Exclude<MiniAppCategory, 'All'>;
  tagline: string;
  description: string;
  Icon: React.ComponentType<ArlenIconProps>;
  slide: 0 | 1 | 2;
  verified: boolean;
}

export interface MiniAppsPrefs {
  addedIds: MiniAppId[];
  pinnedNavbarAppId: MiniAppId | null;
}

export const MINI_APPS_CATALOG: MiniAppDef[] = [
  {
    id: 'arlen-mail',
    name: 'Arlen Mail',
    shortName: 'Mail',
    category: 'Communication',
    tagline: 'Inbox, smart replies & drafts',
    description:
      'The first verified Arlen app. Triage your inbox, search threads, compose clean replies with Arlen, and keep Mail one tap away on your navbar.',
    Icon: ArlenMailIcon,
    slide: 0,
    verified: true,
  },
];

export function isVerifiedMiniAppId(id: unknown): id is MiniAppId {
  return id === 'arlen-mail';
}

export function getMiniAppById(id: MiniAppId | null | undefined): MiniAppDef | null {
  if (!id) return null;
  return MINI_APPS_CATALOG.find((app) => app.id === id) ?? null;
}
