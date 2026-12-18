export type ThemeMode = 'light' | 'dark';

export interface AgentTheme {
  mode: ThemeMode;
  bg: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  muted: string;
  subtle: string;
  border: string;
  shimmerBase: string;
  shimmerHighlight: string;
  danger: string;
  dangerBg: string;
  diffAddBg: string;
  diffAddText: string;
  diffDelBg: string;
  diffDelText: string;
  bookOutline: string;
}

export const LIGHT_THEME: AgentTheme = {
  mode: 'light',
  bg: '#FFFFFF',
  surface: '#F7F7F8',
  surfaceElevated: '#EFEFF2',
  text: '#111111',
  muted: '#6E6E73',
  subtle: '#9A9AA0',
  border: '#E5E5EA',
  shimmerBase: '#7A7A80',
  shimmerHighlight: '#0A0A0C',
  danger: '#DC2626',
  dangerBg: 'rgba(220, 38, 38, 0.045)',
  diffAddBg: 'rgba(16, 185, 129, 0.09)',
  diffAddText: '#047857',
  diffDelBg: 'rgba(220, 38, 38, 0.08)',
  diffDelText: '#B91C1C',
  bookOutline: '#7A7A7E',
};

export const DARK_THEME: AgentTheme = {
  mode: 'dark',
  bg: '#0F0F10',
  surface: '#131314',
  surfaceElevated: '#191919',
  text: '#F4F4F5',
  muted: '#8E8E93',
  subtle: '#636366',
  border: '#262628',
  shimmerBase: '#71717A',
  shimmerHighlight: '#FAFAFA',
  danger: '#F87171',
  dangerBg: 'rgba(248, 113, 113, 0.07)',
  diffAddBg: 'rgba(16, 185, 129, 0.14)',
  diffAddText: '#34D399',
  diffDelBg: 'rgba(248, 113, 113, 0.14)',
  diffDelText: '#FCA5A5',
  bookOutline: '#8E8E93',
};

export const getAgentTheme = (mode: ThemeMode = 'light'): AgentTheme =>
  mode === 'dark' ? DARK_THEME : LIGHT_THEME;
