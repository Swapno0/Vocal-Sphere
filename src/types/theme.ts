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
    swatchSecondary: '#A855F7',
    bgCanvas: '#FDF6FA',
    bgHeader: '#FFFFFF',
    bgSurface: '#FFFFFF',
    bgSurfaceHover: '#FCF0F6',
    bgInset: '#F8ECF3',
    bgElevated: '#F3E1EC',
    borderSubtle: '#EAD5E3',
    borderStrong: '#D6B8CD',
    textPrimary: '#321E33',
    textSecondary: '#6B4E6E',
    textMuted: '#8B6D8E',
    accentPrimary: '#EC4899',
    accentPrimaryHover: '#DB2777',
    accentPrimaryText: '#FFFFFF',
    accentPrimarySoft: 'rgba(236, 72, 153, 0.12)',
    accentSecondary: '#A855F7',
    accentSecondarySoft: 'rgba(168, 85, 247, 0.12)',
    playBtnBg: '#321E33',
    playBtnText: '#FFF8FC',
    waveformInactive: '#DEC5D5',
    sliderTrack: '#E8D3E1',
    sliderThumb: '#FFFFFF',
    sliderThumbBorder: '#BE185D',
    atmosphereCss:
      'radial-gradient(circle at 12% 8%, rgba(244, 114, 182, 0.10), transparent 45%), radial-gradient(circle at 88% 18%, rgba(168, 85, 247, 0.08), transparent 45%)',
  },
  {
    id: 'love',
    label: 'Love',
    colorScheme: 'dark',
    swatchPrimary: '#FB7185',
    swatchSecondary: '#F472B6',
    bgCanvas: '#150A11',
    bgHeader: '#1B0D16',
    bgSurface: '#21111B',
    bgSurfaceHover: '#291622',
    bgInset: '#12080E',
    bgElevated: '#311A28',
    borderSubtle: '#422235',
    borderStrong: '#5E314C',
    textPrimary: '#FFF1F5',
    textSecondary: '#DDAEC2',
    textMuted: '#B37E96',
    accentPrimary: '#FB7185',
    accentPrimaryHover: '#FDA4AF',
    accentPrimaryText: '#2A060E',
    accentPrimarySoft: 'rgba(251, 113, 133, 0.17)',
    accentSecondary: '#F472B6',
    accentSecondarySoft: 'rgba(244, 114, 182, 0.17)',
    playBtnBg: '#FFE4E6',
    playBtnText: '#260812',
    waveformInactive: '#4D293E',
    sliderTrack: '#3D2031',
    sliderThumb: '#FFF1F2',
    sliderThumbBorder: '#881337',
    atmosphereCss:
      'radial-gradient(ellipse at 20% 0%, rgba(251, 113, 133, 0.12), transparent 55%), radial-gradient(ellipse at 85% 90%, rgba(244, 114, 182, 0.08), transparent 50%)',
  },
  {
    id: 'hot',
    label: 'Hot',
    colorScheme: 'dark',
    swatchPrimary: '#F97316',
    swatchSecondary: '#EF4444',
    bgCanvas: '#130B08',
    bgHeader: '#1A0F0B',
    bgSurface: '#20130E',
    bgSurfaceHover: '#281812',
    bgInset: '#100906',
    bgElevated: '#2F1D15',
    borderSubtle: '#42281D',
    borderStrong: '#5E3828',
    textPrimary: '#FFF7ED',
    textSecondary: '#DBB59F',
    textMuted: '#B0846C',
    accentPrimary: '#F97316',
    accentPrimaryHover: '#FB923C',
    accentPrimaryText: '#210B02',
    accentPrimarySoft: 'rgba(249, 115, 22, 0.18)',
    accentSecondary: '#EF4444',
    accentSecondarySoft: 'rgba(239, 68, 68, 0.18)',
    playBtnBg: '#FFEDD5',
    playBtnText: '#1F0B04',
    waveformInactive: '#4C2E21',
    sliderTrack: '#3C241A',
    sliderThumb: '#FFF7ED',
    sliderThumbBorder: '#9A3412',
    atmosphereCss:
      'radial-gradient(ellipse at 50% 0%, rgba(249, 115, 22, 0.12), transparent 60%), radial-gradient(ellipse at 90% 80%, rgba(239, 68, 68, 0.09), transparent 50%)',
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
