// Budget Tracker - Central Application Theme

export const lightColors = {
  primary: '#087F5B',
  primaryLight: '#D1FAE5',
  onPrimary: '#FFFFFF',

  secondary: '#7C3AED',
  secondaryLight: '#EDE9FE',

  background: '#F4F7F6',
  surface: '#FFFFFF',
  surfaceVariant: '#E8EFEB',

  text: '#10251D',
  textSecondary: '#52635B',
  textMuted: '#64748B',

  border: '#DCE5DF',
  divider: '#E5E7EB',

  income: '#16A34A',
  incomeBackground: '#DCFCE7',

  expense: '#DC2626',
  expenseBackground: '#FEE2E2',

  warning: '#D97706',
  warningBackground: '#FEF3C7',

  info: '#2563EB',
  infoBackground: '#DBEAFE',

  success: '#16A34A',
  error: '#DC2626',

  disabled: '#CBD5E1',
  overlay: 'rgba(0, 0, 0, 0.45)',
};

export const darkColors = {
  primary: '#34D399',
  primaryLight: '#164E3A',
  onPrimary: '#06281D',

  secondary: '#A78BFA',
  secondaryLight: '#31245A',

  background: '#101714',
  surface: '#1C2822',
  surfaceVariant: '#29372F',

  text: '#F1F5F3',
  textSecondary: '#B5C4BB',
  textMuted: '#94A3B8',

  border: '#35443B',
  divider: '#2D3B33',

  income: '#4ADE80',
  incomeBackground: '#143D25',

  expense: '#F87171',
  expenseBackground: '#451A1A',

  warning: '#FBBF24',
  warningBackground: '#422C0A',

  info: '#60A5FA',
  infoBackground: '#172F52',

  success: '#4ADE80',
  error: '#F87171',

  disabled: '#475569',
  overlay: 'rgba(0, 0, 0, 0.65)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const borderRadius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  full: 9999,
};

export const typography = {
  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    xxxl: 32,
    display: 40,
  },

  fontWeight: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    extraBold: '800',
  } as const,

  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },
};

export const shadows = {
  small: {
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },

  medium: {
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },

  large: {
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
};

export const chartColors = [
  '#087F5B',
  '#2563EB',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#0891B2',
  '#DB2777',
  '#65A30D',
  '#EA580C',
  '#64748B',
];

export const layout = {
  screenPadding: 16,
  cardPadding: 16,
  minimumTouchSize: 48,
  buttonHeight: 52,
  inputHeight: 52,
  maxContentWidth: 768,
};

export type ThemeMode = 'light' | 'dark' | 'system';

export type ThemeColors = typeof lightColors;

export const lightTheme = {
  dark: false,
  colors: lightColors,
  spacing,
  borderRadius,
  typography,
  shadows,
  chartColors,
  layout,
};

export const darkTheme = {
  dark: true,
  colors: darkColors,
  spacing,
  borderRadius,
  typography,
  shadows,
  chartColors,
  layout,
};

export type AppTheme = typeof lightTheme;