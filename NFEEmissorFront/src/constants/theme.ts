/**
 * Below are the colors that are used in the app. The palette is shared by the
 * redesigned screens and the themed components.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Palette = {
  background: '#F4F5FB',
  backgroundAlt: '#ECEFFB',
  surface: '#FFFFFF',
  surfaceMuted: '#F8F9FE',
  border: '#E4E8F5',
  borderStrong: '#D5DBEE',
  ink: '#141B34',
  inkSoft: '#475069',
  muted: '#7C86A2',
  white: '#FFFFFF',

  indigo: '#4F46E5',
  indigoDark: '#3730A3',
  violet: '#7C3AED',
  purple: '#9333EA',
  fuchsia: '#C026D3',
  pink: '#EC4899',
  rose: '#F43F5E',
  coral: '#FB7185',
  orange: '#F97316',
  amber: '#F59E0B',
  yellow: '#FACC15',
  lime: '#84CC16',
  emerald: '#10B981',
  green: '#059669',
  teal: '#14B8A6',
  cyan: '#06B6D4',
  sky: '#0EA5E9',
  blue: '#3B82F6',

  indigoSoft: '#EEF0FF',
  violetSoft: '#F3EEFF',
  pinkSoft: '#FDF0F7',
  roseSoft: '#FFEFF2',
  orangeSoft: '#FFF3E8',
  amberSoft: '#FFF7E5',
  emeraldSoft: '#E7FAF2',
  greenSoft: '#E8F8EF',
  tealSoft: '#E6FAF8',
  skySoft: '#E6F5FF',
  blueSoft: '#EAF2FF',

  success: '#059669',
  warning: '#D97706',
  danger: '#DC2626',
  dangerSoft: '#FFE9E9',
} as const;

export type GradientColors = readonly [string, string, ...string[]];

export const Colors = {
  light: {
    text: Palette.ink,
    background: Palette.background,
    backgroundElement: Palette.surface,
    backgroundSelected: Palette.indigoSoft,
    textSecondary: Palette.inkSoft,
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
