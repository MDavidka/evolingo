/* Server provider logos for Orb server selection.
   InstaBox features a circular dark badge with a geometric striped 3D cube;
   Hetzner uses its circular red H mark; Vultr uses its two-tone blue V ribbon. */

export type ServerProviderId = 'instabox' | 'hetzner' | 'vultr';

export interface ServerProvider {
  id: ServerProviderId;
  name: string;
  credential: string;
}

export const SERVER_PROVIDERS: ServerProvider[] = [
  { id: 'instabox', name: 'InstaBox', credential: 'API key' },
  { id: 'hetzner', name: 'Hetzner', credential: 'API token' },
  { id: 'vultr', name: 'Vultr', credential: 'API key' },
];

export const SERVER_PROVIDER_SVGS: Record<ServerProviderId, string> = {
  instabox:
    '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="11.5" fill="#111111"/><path d="M12 5.4L17.7 8.7L12 12L6.3 8.7Z" fill="#FFFFFF"/><path d="M6.3 8.7L12 12V18.6L6.3 15.3Z" fill="none" stroke="#FFFFFF" stroke-width="1.2" stroke-linejoin="round"/><path d="M6.8 10.7L11.5 13.4M6.8 12.6L11.5 15.3M6.8 14.5L11.5 17.2" stroke="#FFFFFF" stroke-width="1.05" stroke-linecap="round"/><path d="M17.7 8.7L12 12V18.6L17.7 15.3Z" fill="none" stroke="#FFFFFF" stroke-width="1.2" stroke-linejoin="round"/><path d="M17.2 10.7L12.5 13.4M17.2 12.6L12.5 15.3M17.2 14.5L12.5 17.2" stroke="#FFFFFF" stroke-width="1.05" stroke-linecap="round"/></svg>',
  hetzner:
    '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="11.5" fill="#D50C2D"/><path fill="#FFFFFF" d="M6.6 5.8h2.6v4.8h5.6V5.8h2.6v12.4h-2.6v-5.1H9.2v5.1H6.6z"/></svg>',
  vultr:
    '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="#007BFC" d="M8.36 3.17A1.19 1.19 0 007.35 2.6H2.1a1.15 1.15 0 00-.98 1.76l9.88 15.96a1.16 1.16 0 001.96 0l3.02-4.88a1.15 1.15 0 000-1.22z"/><path fill="#4BA3FF" d="M18.35 11.45a1.15 1.15 0 001.96 0l2.57-4.15a1.15 1.15 0 00-.98-1.76h-5.25a1.15 1.15 0 00-.98 1.76z"/></svg>',
};
