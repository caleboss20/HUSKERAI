export type ThemeMode = 'light' | 'dark';

/** Semantic tokens for themed screens */
export type AppTheme = {
  mode: ThemeMode;
  bg: string;
  bgElevated: string;
  bgMuted: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  cta: string;
  ctaText: string;
  /** Active chrome (tabs, underlines) — deeper green in light mode */
  accent: string;
  splash: string;
  splashText: string;
  danger: string;
  inputBg: string;
  tabInactive: string;
  overlay: string;
  successSoft: string;
};

export const brand = {
  cta: '#B7E33B',
  ctaText: '#14240A',
  splash: '#1f3307',
  cocoaDeep: '#1b2c08',
  cocoaMid: '#3d5c14',
  /** Softer forest green for light-mode text / underlines */
  accentLight: '#2F6B22',
  danger: '#B42318',
} as const;

export const lightTheme: AppTheme = {
  mode: 'light',
  bg: '#F4F7EF',
  bgElevated: '#FFFFFF',
  bgMuted: '#F3F4F6',
  text: '#111111',
  textSecondary: '#4B5563',
  textMuted: '#9CA3AF',
  border: '#E8EDE4',
  cta: brand.cta,
  ctaText: brand.ctaText,
  accent: brand.accentLight,
  splash: brand.splash,
  splashText: '#FFFFFF',
  danger: brand.danger,
  inputBg: '#EAF1E0',
  tabInactive: '#9CA3AF',
  overlay: 'rgba(0,0,0,0.45)',
  successSoft: '#E8F5C8',
};

/**
 * Dark kit: true black canvas, charcoal cards, neon Husker green.
 * Depth from contrast — no box shadows.
 */
export const darkTheme: AppTheme = {
  mode: 'dark',
  bg: '#000000',
  bgElevated: '#1A1A1A',
  bgMuted: '#121212',
  text: '#FFFFFF',
  textSecondary: '#A3A3A3',
  textMuted: '#737373',
  border: '#2A2A2A',
  cta: brand.cta,
  ctaText: brand.ctaText,
  accent: brand.cta,
  splash: '#0A0A0A',
  splashText: '#FFFFFF',
  danger: '#F87171',
  inputBg: '#1A1A1A',
  tabInactive: '#737373',
  overlay: 'rgba(0,0,0,0.72)',
  successSoft: 'rgba(183,227,59,0.18)',
};

/** Legacy static light palette (auth / older screens) */
export const colors = {
  splash: brand.splash,
  brandDark: '#ffffff',
  white: '#FFFFFF',
  black: '#000000',
  cta: brand.cta,
  ctaText: brand.ctaText,
  overlay: 'rgba(8, 16, 4, 0.72)',
  cocoaDeep: brand.cocoaDeep,
  cocoaBrown: brand.splash,
  cocoaMid: brand.cocoaMid,
  huskTan: '#A8C86A',
  cream: '#FFFFFF',
  inputBg: '#EAF1E0',
  muted: '#8B9580',
  border: '#D8E0CF',
  danger: brand.danger,
} as const;
