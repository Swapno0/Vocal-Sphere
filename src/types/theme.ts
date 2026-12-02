export type ThemeId = 'dark' | 'rainy' | 'cute' | 'love' | 'hot' | 'cool';

export interface ThemeTokens {
  id: ThemeId;
  label: string;
  colorScheme: 'dark' | 'light';
  swatchPrimary: string;
  swatchSecondary: string;
  bgCanvas: string;
  bgHeader: string;
  bgSurface: string;
  bgSurfaceHover: string;
  bgInset: string;
  bgElevated: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accentPrimary: string;
  accentPrimaryHover: string;
  accentPrimaryText: string;
  accentPrimarySoft: string;
  accentSecondary: string;
  accentSecondarySoft: string;
  playBtnBg: string;
  playBtnText: string;
  waveformInactive: string;
  sliderTrack: string;
  sliderThumb: string;
  sliderThumbBorder: string;
  atmosphereCss: string;
}

export const THEMES: ThemeTokens[] = [
  {
    id: 'dark',
    label: 'Dark',
    colorScheme: 'dark',
    swatchPrimary: '#14B8A6',
    swatchSecondary: '#F59E0B',
    bgCanvas: '#0B0D11',
    bgHeader: '#0E1219',
    bgSurface: '#12161E',
    bgSurfaceHover: '#161B25',
    bgInset: '#0B0D11',
    bgElevated: '#1A212E',
    borderSubtle: '#222938',
    borderStrong: '#334155',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#7B879B',
    accentPrimary: '#14B8A6',
    accentPrimaryHover: '#2DD4BF',
    accentPrimaryText: '#041513',
    accentPrimarySoft: 'rgba(20, 184, 166, 0.16)',
    accentSecondary: '#F59E0B',
    accentSecondarySoft: 'rgba(245, 158, 11, 0.16)',
    playBtnBg: '#F8FAFC',
    playBtnText: '#0B0D11',
    waveformInactive: '#2B3445',
    sliderTrack: '#242B38',
    sliderThumb: '#F8FAFC',
    sliderThumbBorder: '#0F172A',
    atmosphereCss: 'none',
  },
  {
    id: 'rainy',
    label: 'Rainy',
    colorScheme: 'dark',
    swatchPrimary: '#38BDF8',
    swatchSecondary: '#818CF8',
    bgCanvas: '#0C1219',
    bgHeader: '#0F1721',
    bgSurface: '#131D29',
    bgSurfaceHover: '#182433',
    bgInset: '#0A1017',
    bgElevated: '#1C2A3B',
    borderSubtle: '#233346',
    borderStrong: '#344B66',
    textPrimary: '#F1F5F9',
    textSecondary: '#98AEC5',
    textMuted: '#7189A3',
    accentPrimary: '#38BDF8',
    accentPrimaryHover: '#7DD3FC',
    accentPrimaryText: '#061926',
    accentPrimarySoft: 'rgba(56, 189, 248, 0.16)',
    accentSecondary: '#818CF8',
    accentSecondarySoft: 'rgba(129, 140, 248, 0.16)',
    playBtnBg: '#E0F2FE',
    playBtnText: '#081726',
    waveformInactive: '#2A3B4F',
    sliderTrack: '#223142',
    sliderThumb: '#E0F2FE',
    sliderThumbBorder: '#0F172A',
    atmosphereCss:
      'repeating-linear-gradient(108deg, transparent 0px, transparent 34px, rgba(125, 211, 252, 0.03) 34px, rgba(125, 211, 252, 0.03) 35px), radial-gradient(ellipse at top, rgba(56, 189, 248, 0.08), transparent 65%)',
  },
  {
    id: 'cute',
    label: 'Cute',
    colorScheme: 'light',
    swatchPrimary: '#EC4899',
    swatchSecondary: '#F472B6',
    bgCanvas: '#FDE8F3',
    bgHeader: '#FFF6FA',
    bgSurface: '#FFF8FC',
    bgSurfaceHover: '#FCEAF4',
    bgInset: '#FADAE9',
    bgElevated: '#F8CBE0',
    borderSubtle: '#F3B4D3',
    borderStrong: '#E78BB9',
    textPrimary: '#4A1230',
    textSecondary: '#86355F',
    textMuted: '#A85680',
    accentPrimary: '#EC4899',
    accentPrimaryHover: '#DB2777',
    accentPrimaryText: '#FFFFFF',
    accentPrimarySoft: 'rgba(236, 72, 153, 0.16)',
    accentSecondary: '#F472B6',
    accentSecondarySoft: 'rgba(244, 114, 182, 0.18)',
    playBtnBg: '#DB2777',
    playBtnText: '#FFFFFF',
    waveformInactive: '#F0B3D1',
    sliderTrack: '#F5C4DC',
    sliderThumb: '#FFFFFF',
    sliderThumbBorder: '#DB2777',
    atmosphereCss:
      'radial-gradient(circle at 12% 10%, rgba(244, 114, 182, 0.28), transparent 46%), radial-gradient(circle at 88% 18%, rgba(236, 72, 153, 0.18), transparent 46%), radial-gradient(circle at 50% 90%, rgba(251, 207, 232, 0.45), transparent 55%)',
  },
  {
    id: 'love',
    label: 'Love',
    colorScheme: 'dark',
    swatchPrimary: '#DC2626',
    swatchSecondary: '#FB7185',
    bgCanvas: '#150609',
    bgHeader: '#1C080C',
    bgSurface: '#230B10',
    bgSurfaceHover: '#2D0F16',
    bgInset: '#120508',
    bgElevated: '#38121A',
    borderSubtle: '#521C27',
    borderStrong: '#7A2A3B',
    textPrimary: '#FFF1F2',
    textSecondary: '#F2B6C0',
    textMuted: '#C77A87',
    accentPrimary: '#DC2626',
    accentPrimaryHover: '#EF4444',
    accentPrimaryText: '#FFFFFF',
    accentPrimarySoft: 'rgba(220, 38, 38, 0.24)',
    accentSecondary: '#FB7185',
    accentSecondarySoft: 'rgba(251, 113, 133, 0.20)',
    playBtnBg: '#DC2626',
    playBtnText: '#FFFFFF',
    waveformInactive: '#5C222E',
    sliderTrack: '#471822',
    sliderThumb: '#FFF1F2',
    sliderThumbBorder: '#991B1B',
    atmosphereCss:
      'radial-gradient(circle at 16% 12%, rgba(220, 38, 38, 0.24), transparent 48%), radial-gradient(circle at 86% 20%, rgba(251, 113, 133, 0.15), transparent 46%), radial-gradient(circle at 50% 92%, rgba(185, 28, 28, 0.20), transparent 55%)',
  },
  {
    id: 'hot',
    label: 'Hot',
    colorScheme: 'dark',
    swatchPrimary: '#FF5500',
    swatchSecondary: '#FF1E1E',
    bgCanvas: '#110503',
    bgHeader: '#180804',
    bgSurface: '#1D0A05',
    bgSurfaceHover: '#280F08',
    bgInset: '#100402',
    bgElevated: '#31130A',
    borderSubtle: '#581F0E',
    borderStrong: '#8A3014',
    textPrimary: '#FFF7ED',
    textSecondary: '#FDBA8C',
    textMuted: '#D97B4A',
    accentPrimary: '#FF5500',
    accentPrimaryHover: '#FF7324',
    accentPrimaryText: '#1A0500',
    accentPrimarySoft: 'rgba(255, 85, 0, 0.24)',
    accentSecondary: '#FF2424',
    accentSecondarySoft: 'rgba(255, 36, 36, 0.22)',
    playBtnBg: '#FF5500',
    playBtnText: '#1A0500',
    waveformInactive: '#572010',
    sliderTrack: '#44180B',
    sliderThumb: '#FDE047',
    sliderThumbBorder: '#9A3412',
    atmosphereCss:
      'radial-gradient(ellipse at 50% 105%, rgba(255, 68, 0, 0.28), transparent 58%), radial-gradient(ellipse at 18% 0%, rgba(239, 68, 68, 0.22), transparent 50%), radial-gradient(ellipse at 86% 12%, rgba(250, 204, 21, 0.14), transparent 45%)',
  },
  {
    id: 'cool',
    label: 'Cool',
    colorScheme: 'light',
    swatchPrimary: '#0284C7',
    swatchSecondary: '#0D9488',
    bgCanvas: '#EFF6FA',
    bgHeader: '#FFFFFF',
    bgSurface: '#FFFFFF',
    bgSurfaceHover: '#F0F8FC',
    bgInset: '#E4EFF5',
    bgElevated: '#D8E8F2',
    borderSubtle: '#C9DDE9',
    borderStrong: '#A9C7DA',
    textPrimary: '#0B1E2D',
    textSecondary: '#3C5B73',
    textMuted: '#5D7B91',
    accentPrimary: '#0284C7',
    accentPrimaryHover: '#0369A1',
    accentPrimaryText: '#FFFFFF',
    accentPrimarySoft: 'rgba(2, 132, 199, 0.12)',
    accentSecondary: '#0D9488',
    accentSecondarySoft: 'rgba(13, 148, 136, 0.12)',
    playBtnBg: '#0B1E2D',
    playBtnText: '#F0F9FF',
    waveformInactive: '#BDD4E3',
    sliderTrack: '#CEE0EC',
    sliderThumb: '#FFFFFF',
    sliderThumbBorder: '#0369A1',
    atmosphereCss:
      'radial-gradient(ellipse at 80% 0%, rgba(56, 189, 248, 0.12), transparent 55%), radial-gradient(ellipse at 10% 85%, rgba(20, 184, 166, 0.09), transparent 50%)',
  },
];

export function getThemeTokens(id: ThemeId): ThemeTokens {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
