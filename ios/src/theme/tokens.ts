export const EvoTheme = {
  colors: {
    canvas: '#FFFFFF',
    surface: '#F6F6F6',
    surfaceAlt: '#F6F6F6',
    surfacePressed: '#EBEBEF',
    sidebarSelected: '#F3F3F5',
    ink: '#101010',
    inkSoft: '#25252A',
    secondary: '#626262',
    tertiary: '#6E6E73',
    line: '#E0E0E0',
    chip: '#F2F2F2',
    dark: '#151515',
    accent: '#C97B5D',
    lineStrong: '#858585',
    action: '#101010',
    actionPressed: '#262626',
    onAction: '#FFFFFF',
    link: '#101010',
    chatBluePill: '#3265EB',
    success: '#218347',
    warning: '#946200',
    danger: '#C62828',
    info: '#0066CC',
    messageUser: '#F2F2F4',
    glassFill: 'rgba(255, 255, 255, 0.90)',
    glassBorder: 'rgba(224, 224, 224, 0.85)',
    ambientGradient: ['#FFFFFF', '#E6EEF7', '#B7C8DE', '#A8BDD9'] as const,
  },
  typography: {
    assistantText: 16,
    userText: 16,
    lineHeight: 24,
    sidebarTitle: 26,
    sidebarNav: 17,
    sectionHeader: 14,
    cardTitle: 16,
    secondaryLabel: 13,
    composerText: 16,
    actionIcon: 19,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    turn: 26,
  },
  radius: {
    userBubble: 22,
    composerIdle: 29,
    composerFocused: 24,
    searchField: 18,
    card: 24,
    tile: 16,
    sheet: 32,
    layer: 28,
    pill: 999,
    control: 16,
    iconControl: 12,
    surface: 24,
    nested: 16,
  },
  layout: {
    touchTarget: 44,
    sidebarNavRowHeight: 48,
    actionIconGap: 18,
    horizontalPadding: 20,
  },
};

export const Colors = {
  background: EvoTheme.colors.canvas,
  surfaceWhite: EvoTheme.colors.canvas,
  surfaceInput: EvoTheme.colors.surfaceAlt,
  iconTileBg: EvoTheme.colors.surface,
  textPrimary: EvoTheme.colors.ink,
  textSecondary: EvoTheme.colors.secondary,
  textMuted: EvoTheme.colors.tertiary,
  borderSubtle: EvoTheme.colors.line,
  primaryDark: EvoTheme.colors.action,
  progressTrack: '#ECECEF',
  progressFill: EvoTheme.colors.action,
};

export const Radii = {
  pill: 999,
  card: EvoTheme.radius.card,
  iconTile: EvoTheme.radius.tile,
  foregroundSheet: 36,
};

export const Layout = {
  screenHorizontalPadding: EvoTheme.layout.horizontalPadding,
  composerHorizontalMargin: 16,
  minTapTarget: EvoTheme.layout.touchTarget,
};

export const Typography = {
  sectionHeading: {
    fontSize: 16.5,
    fontWeight: '600' as const,
    color: EvoTheme.colors.ink,
  },
  cardTitle: {
    fontSize: EvoTheme.typography.cardTitle,
    fontWeight: '600' as const,
    color: EvoTheme.colors.ink,
  },
  secondaryLabel: {
    fontSize: EvoTheme.typography.secondaryLabel,
    fontWeight: '400' as const,
    color: EvoTheme.colors.secondary,
  },
};

export const Shadows = {
  floatingControl: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  card: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
};
