import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import type { StyleProp, ViewStyle } from 'react-native';

/** Arlen UI icon pack (24x24, 2px rounded stroke) + preserved monochrome core icons. */
/** The one stroke every icon uses at every size. Pass it instead of literals. */
export const ARLEN_ICON_STROKE = 2;

export interface ArlenIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  filled?: boolean;
  pillColor?: string;
  style?: StyleProp<ViewStyle>;
}

/** Resolve inner cutout contrast so filled cutouts never disappear against white ink. */
function resolveCutout(color: string, pillColor?: string): string {
  if (pillColor && !(pillColor.toUpperCase() === '#FFFFFF' && (color.toUpperCase() === '#FFFFFF' || color.toLowerCase() === 'white'))) {
    return pillColor;
  }
  const c = color.trim().toLowerCase();
  return c === '#ffffff' || c === '#fff' || c === 'white' ? '#111111' : (pillColor ?? '#FFFFFF');
}

/** Arlen pack (Home & Hub): pebble-home — Pebble Home (tab mark for Home) */
export function ArlenHomeIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#F2F2F2', style }: ArlenIconProps) {
  void pillColor;
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M10.4 4.6a2.5 2.5 0 0 1 3.2 0l6.4 5.3a2.5 2.5 0 0 1 .9 1.9V18a3 3 0 0 1-3 3h-3.4a.6.6 0 0 1-.6-.6v-4a1.9 1.9 0 1 0-3.8 0v4a.6.6 0 0 1-.6.6H6.1a3 3 0 0 1-3-3v-6.2a2.5 2.5 0 0 1 .9-1.9l6.4-5.3Z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M4.5 10.6 10.7 5.4a2 2 0 0 1 2.6 0l6.2 5.2a2 2 0 0 1 .7 1.5V18a2.5 2.5 0 0 1-2.5 2.5H6.3A2.5 2.5 0 0 1 3.8 18v-5.9a2 2 0 0 1 .7-1.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9.8 20.5v-4.2a2.2 2.2 0 0 1 4.4 0v4.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (AI & Companion): cloud-buddy — Cloud Buddy (tab mark for Orb) */
export function ArlenOrbIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#F2F2F2', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M8.5 20.5c-3.3 0-5.8-2.3-5.8-5.4 0-1.4.6-2.8 1.5-3.8-.2-.6-.3-1.3-.3-1.9 0-3 2.5-5.4 5.6-5.4 1.1 0 2.1.3 3 .9 1.1-1.1 2.5-1.8 4.1-1.8 3.1 0 5.6 2.4 5.6 5.4 0 .7-.1 1.4-.4 2.1 1.3 1 2.1 2.5 2.1 4.2 0 3.2-2.7 5.7-6 5.7H8.5Z" fill={color} />
      <Path d="M9.2 12.8c.4-.7 1.2-.7 1.6 0" fill="none" stroke={cutout} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M13.8 12.8c.4-.7 1.2-.7 1.6 0" fill="none" stroke={cutout} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M8.5 19.5c-2.8 0-4.8-1.9-4.8-4.4 0-1.3.6-2.5 1.5-3.3-.2-.6-.3-1.2-.3-1.8 0-2.5 2-4.5 4.6-4.5 1 0 1.9.3 2.7.9.9-1.2 2.3-1.9 3.9-1.9 2.6 0 4.6 2 4.6 4.5 0 .7-.1 1.3-.4 1.9 1.2.8 2 2.1 2 3.7 0 2.7-2.2 4.9-5 4.9H8.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9.2 12.6c.4-.7 1.2-.7 1.6 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M13.8 12.6c.4-.7 1.2-.7 1.6 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Create & Media): tilted-gallery — Tilted Polaroids (tab mark for Images) */
export function ArlenImageIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#F2F2F2', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="9.5" y="4.2" width="11.5" height="11.5" rx="3" transform="rotate(12 15.25 10)" fill={color} opacity={0.35} />
      <Rect x="3.2" y="6.8" width="13.2" height="13.2" rx="3.4" transform="rotate(-7 9.8 13.4)" fill={color} />
      <Circle cx="12" cy="11.2" r="1.25" fill={cutout} />
      <Path d="m5.5 16.8 2.8-2.7a1.3 1.3 0 0 1 1.85.05l3.5 3.1" fill="none" stroke={cutout} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3.5" y="7" width="12.5" height="12.5" rx="3" transform="rotate(-7 9.75 13.25)" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m5.5 16.5 2.7-2.6a1.4 1.4 0 0 1 2 .1l3.6 3.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="11.8" cy="11.2" r="1.1" fill={color} />
      <Path d="M10.5 6.3 11 5.2a2.5 2.5 0 0 1 2.9-1.4l5.4 1.4a2.5 2.5 0 0 1 1.8 3l-1.5 5.8a2.5 2.5 0 0 1-2.5 1.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Tools & Agents): clover-grid — Pebble Grid (tab mark for Artifacts) */
export function ArlenArtifactsIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#F2F2F2', style }: ArlenIconProps) {
  void pillColor;
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3.8" y="3.8" width="7.1" height="7.1" rx="2.6" fill={color} />
      <Circle cx="16.65" cy="7.35" r="3.55" fill={color} />
      <Circle cx="7.35" cy="16.65" r="3.55" fill={color} />
      <Rect x="13.1" y="13.1" width="7.1" height="7.1" rx="2.6" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="4.2" y="4.2" width="6.3" height="6.3" rx="2.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x="13.5" y="4.2" width="6.3" height="6.3" rx="3.15" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x="4.2" y="13.5" width="6.3" height="6.3" rx="3.15" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x="13.5" y="13.5" width="6.3" height="6.3" rx="2.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): soft-menu — Soft Menu */
export function ArlenTwoLineMenuIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="4" y="7.6" width="16" height="2.6" rx="1.3" fill={color} />
      <Rect x="4" y="13.8" width="11" height="2.6" rx="1.3" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M5 9h14" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M5 15h9.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): arrow-back — Arrow Back */
export function ArlenBackIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="9" fill={color} />
      <Path d="M15.5 12h-7m3-3.2L8.2 12l3.3 3.2" fill="none" stroke={cutout} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M19 12H5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m10.5 6.5-5.5 5.5 5.5 5.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): arrow-down — Arrow Down */
export function ArlenArrowDownIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="9" fill={color} />
      <Path d="M12 8.5v7m-3.2-3 3.2 3.3 3.2-3.3" fill="none" stroke={cutout} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 5v14" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m6.5 13.5 5.5 5.5 5.5-5.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): search-lens — Search Lens */
export function ArlenSearchIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="11" cy="11" r="7" fill={color} />
      <Path d="m16.2 16.2 3.8 3.8" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="11" cy="11" r="3" fill={cutout} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="11" cy="11" r="6.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="m16 16 4 4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): soft-mic — Microphone */
export function ArlenMicIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="8.5" y="3" width="7" height="11.2" rx="3.5" fill={color} />
      <Path d="M5.5 11.2a6.5 6.5 0 0 0 13 0M12 17.7V20.8M9.2 20.8h5.6" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="8.8" y="3.5" width="6.4" height="10.5" rx="3.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M5.5 11.2a6.5 6.5 0 0 0 13 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 17.7V21" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9.2 21h5.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (AI & Companion): voice-aura — Voice Aura */
export function ArlenWaveIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="2.75" y="9" width="2.5" height="6" rx="1.25" fill={color} />
      <Rect x="6.75" y="6" width="2.5" height="12" rx="1.25" fill={color} />
      <Rect x="10.75" y="3.5" width="2.5" height="17" rx="1.25" fill={color} />
      <Rect x="14.75" y="6.5" width="2.5" height="11" rx="1.25" fill={color} />
      <Rect x="18.75" y="9" width="2.5" height="6" rx="1.25" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M4 10v4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8 7v10" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 4.5v15" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M16 7.5v9" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M20 10v4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): paperclip-assets — Paperclip */
export function ArlenAttachIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M15.75 8v7.5a3.75 3.75 0 0 1-7.5 0V7.1a2.6 2.6 0 0 1 5.2 0v7.7a1.25 1.25 0 0 1-2.5 0V8.5" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M15.75 8v7.5a3.75 3.75 0 0 1-7.5 0V7.1a2.6 2.6 0 0 1 5.2 0v7.7a1.25 1.25 0 0 1-2.5 0V8.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): uploaded-assets — Uploaded Assets */
export function ArlenFilesIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="8" y="3" width="12.5" height="14" rx="3.2" fill={color} opacity={0.32} />
      <Rect x="3.5" y="6.5" width="13.5" height="14" rx="3.4" fill={color} />
      <Path d="M7.5 11.5h5.5M7.5 15h3.5" fill="none" stroke={cutout} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="4" y="6.5" width="13" height="13.5" rx="3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8 6.5V5.5A2.5 2.5 0 0 1 10.5 3h7A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8 11.5h5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8 15h3.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): new-chat — New Chat */
export function ArlenComposeIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M11.8 4.5H7.5a3.5 3.5 0 0 0-3.5 3.5v8.5A3.5 3.5 0 0 0 7.5 20H16a3.5 3.5 0 0 0 3.5-3.5v-4.3l-5.3 5.3a1.5 1.5 0 0 1-.7.4l-3.6.9a1.2 1.2 0 0 1-1.45-1.45l.9-3.6c.07-.27.2-.51.4-.7l2.05-2.05V4.5Z" fill={color} opacity={0.28} />
      <Path d="M16.5 4.3a2 2 0 0 1 2.8 2.8l-6.6 6.6-3.4.8.8-3.4 6.4-6.8Z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12.5 4.5H7.5a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3v-5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9.5 14.5 10.3 11.3 16.8 4.8A1.7 1.7 0 0 1 19.2 7.2L12.7 13.7 9.5 14.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): new-chat — New Chat */
export function ArlenNoteIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M11.8 4.5H7.5a3.5 3.5 0 0 0-3.5 3.5v8.5A3.5 3.5 0 0 0 7.5 20H16a3.5 3.5 0 0 0 3.5-3.5v-4.3l-5.3 5.3a1.5 1.5 0 0 1-.7.4l-3.6.9a1.2 1.2 0 0 1-1.45-1.45l.9-3.6c.07-.27.2-.51.4-.7l2.05-2.05V4.5Z" fill={color} opacity={0.28} />
      <Path d="M16.5 4.3a2 2 0 0 1 2.8 2.8l-6.6 6.6-3.4.8.8-3.4 6.4-6.8Z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12.5 4.5H7.5a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3v-5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9.5 14.5 10.3 11.3 16.8 4.8A1.7 1.7 0 0 1 19.2 7.2L12.7 13.7 9.5 14.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (AI & Companion): spark-chat — Sparkle Chat */
export function ArlenChatIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 3C6.75 3 2.5 6.85 2.5 11.6c0 1.95.78 3.74 2.08 5.18L3.4 20.4a.6.6 0 0 0 .73.76l3.94-1.08c1.22.52 2.55.82 3.93.82 5.25 0 9.5-3.85 9.5-8.6S17.25 3 12 3Z" fill={color} />
      <Path d="M12 8c.45 2.05 1.55 3.15 3.6 3.6-2.05.45-3.15 1.55-3.6 3.6-.45-2.05-1.55-3.15-3.6-3.6 2.05-.45 3.15-1.55 3.6-3.6Z" fill={cutout} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 3.5c4.97 0 9 3.65 9 8.15 0 4.5-4.03 8.15-9 8.15-1.45 0-2.82-.31-4.03-.87L4 20l1.15-3.4C3.8 15.2 3 13.5 3 11.65 3 7.15 7.03 3.5 12 3.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 8.2c.4 1.9 1.4 2.9 3.3 3.3-1.9.4-2.9 1.4-3.3 3.3-.4-1.9-1.4-2.9-3.3-3.3 1.9-.4 2.9-1.4 3.3-3.3Z" fill={color} />
    </Svg>
  );
}

/** Arlen pack (AI & Companion): spark-chat — Sparkle Chat (sidebar Chat) */
export function ArlenChatDoubleIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 3C6.75 3 2.5 6.85 2.5 11.6c0 1.95.78 3.74 2.08 5.18L3.4 20.4a.6.6 0 0 0 .73.76l3.94-1.08c1.22.52 2.55.82 3.93.82 5.25 0 9.5-3.85 9.5-8.6S17.25 3 12 3Z" fill={color} />
      <Path d="M12 8c.45 2.05 1.55 3.15 3.6 3.6-2.05.45-3.15 1.55-3.6 3.6-.45-2.05-1.55-3.15-3.6-3.6 2.05-.45 3.15-1.55 3.6-3.6Z" fill={cutout} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 3.5c4.97 0 9 3.65 9 8.15 0 4.5-4.03 8.15-9 8.15-1.45 0-2.82-.31-4.03-.87L4 20l1.15-3.4C3.8 15.2 3 13.5 3 11.65 3 7.15 7.03 3.5 12 3.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 8.2c.4 1.9 1.4 2.9 3.3 3.3-1.9.4-2.9 1.4-3.3 3.3-.4-1.9-1.4-2.9-3.3-3.3 1.9-.4 2.9-1.4 3.3-3.3Z" fill={color} />
    </Svg>
  );
}

/** Arlen pack (Tools & Agents): terminal-bot — Agent Box */
export function ArlenTerminalIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3" y="4.5" width="18" height="15" rx="4.5" fill={color} />
      <Path d="m8 10 2.5 2-2.5 2M13 14h3" fill="none" stroke={cutout} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3.5" y="5" width="17" height="14" rx="4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m8 10 2.5 2-2.5 2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M13 14h3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Tools & Agents): terminal-bot — Agent Box (sidebar Cowork) */
export function ArlenCoworkPlayIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3" y="4.5" width="18" height="15" rx="4.5" fill={color} />
      <Path d="m8 10 2.5 2-2.5 2M13 14h3" fill="none" stroke={cutout} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3.5" y="5" width="17" height="14" rx="4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m8 10 2.5 2-2.5 2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M13 14h3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (AI & Companion): orbit-orb — Orbiting Orb */
export function ArlenCoworkIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="6" fill={color} />
      <Path d="M19 7.8c1.9.4 3 1.2 3 2.2 0 2.1-4.5 3.8-10 3.8S2 12.1 2 10c0-1.1 1.2-2.1 3.2-2.8" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="19.2" cy="5.5" r="1.75" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="5.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M18.6 7.4c2.1.3 3.4 1.3 3.4 2.6 0 2.2-4.5 4-10 4s-10-1.8-10-4c0-1.3 1.4-2.4 3.6-3.1" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="19" cy="6" r="1.5" fill={color} />
    </Svg>
  );
}

/** Arlen pack (Create & Media): layers-deck — Idea Stack (sidebar Library) */
export function ArlenLibraryFolderIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M11.3 3.4a1.5 1.5 0 0 1 1.4 0l8 4.2a1 1 0 0 1 0 1.8l-8 4.2a1.5 1.5 0 0 1-1.4 0l-8-4.2a1 1 0 0 1 0-1.8l8-4.2Z" fill={color} />
      <Path d="M3.5 13.2 12 17.7l8.5-4.5" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M3.5 17.2 12 21.7l8.5-4.5" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 4 3.5 8.5 12 13l8.5-4.5L12 4Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M3.5 13 12 17.5 20.5 13" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M3.5 17 12 21.5 20.5 17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Create & Media): layers-deck — Idea Stack */
export function ArlenSpacesIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M11.3 3.4a1.5 1.5 0 0 1 1.4 0l8 4.2a1 1 0 0 1 0 1.8l-8 4.2a1.5 1.5 0 0 1-1.4 0l-8-4.2a1 1 0 0 1 0-1.8l8-4.2Z" fill={color} />
      <Path d="M3.5 13.2 12 17.7l8.5-4.5" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M3.5 17.2 12 21.7l8.5-4.5" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 4 3.5 8.5 12 13l8.5-4.5L12 4Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M3.5 13 12 17.5 20.5 13" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M3.5 17 12 21.5 20.5 17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Tools & Agents): plugin-cube — Plugin Block (sidebar Plugins) */
export function ArlenPuzzleIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M11.2 3.2a1.6 1.6 0 0 1 1.6 0l7.2 4.1a1.6 1.6 0 0 1 .8 1.4v7a1.6 1.6 0 0 1-.8 1.4l-7.2 4.1a1.6 1.6 0 0 1-1.6 0L4 17.1a1.6 1.6 0 0 1-.8-1.4v-7a1.6 1.6 0 0 1 .8-1.4l7.2-4.1Z" fill={color} />
      <Path d="M12 12 19.5 7.8M12 12v8.8M12 12 4.5 7.8" fill="none" stroke={cutout} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 3.5 19.5 7.8v8.4L12 20.5l-7.5-4.3V7.8L12 3.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 12 19.5 7.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 12v8.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 12 4.5 7.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): plugin-plug — Plug Orbit */
export function ArlenConnectorsIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="8.8" fill={color} />
      <Path d="M9.8 8v2.5M14.2 8v2.5" fill="none" stroke={cutout} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8.5 10.5h7v1.8a3.5 3.5 0 0 1-7 0v-1.8Z" fill={cutout} />
      <Path d="M12 15.6v4.6" fill="none" stroke={cutout} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="8.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M9.8 8.3v2.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M14.2 8.3v2.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8.5 10.7h7v1.7a3.5 3.5 0 0 1-7 0v-1.7Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 15.9v3.9" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): project-folder — Project Folder */
export function ArlenFolderIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M3 7.5A3 3 0 0 1 6 4.5h3.3a2.5 2.5 0 0 1 1.9.85l1 1.15a1 1 0 0 0 .8.35H18a3 3 0 0 1 3 3V17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7.5Z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h3.2a2 2 0 0 1 1.5.7l1.1 1.3a1.5 1.5 0 0 0 1.2.5H18a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 18 19.5H6A2.5 2.5 0 0 1 3.5 17V7.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): project-folder — Project Folder */
export function ArlenProjectsIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M3 7.5A3 3 0 0 1 6 4.5h3.3a2.5 2.5 0 0 1 1.9.85l1 1.15a1 1 0 0 0 .8.35H18a3 3 0 0 1 3 3V17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7.5Z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h3.2a2 2 0 0 1 1.5.7l1.1 1.3a1.5 1.5 0 0 0 1.2.5H18a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 18 19.5H6A2.5 2.5 0 0 1 3.5 17V7.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): clock-time — Time Clock */
export function ArlenClockIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="9" fill={color} />
      <Path d="M12 7.5V12l3.1 1.9" fill="none" stroke={cutout} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M12 7.5V12l3 1.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): copy-text — Copy Message */
export function ArlenCopyIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="4" y="4" width="11.5" height="11.5" rx="3" fill={color} opacity={0.32} />
      <Rect x="8.5" y="8.5" width="11.5" height="11.5" rx="3" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="8.5" y="8.5" width="11" height="11" rx="2.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M15.5 8.5V7A2.5 2.5 0 0 0 13 4.5H7A2.5 2.5 0 0 0 4.5 7v6A2.5 2.5 0 0 0 7 15.5h1.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): thumb-like — Like */
export function ArlenLikeIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3" y="10.2" width="4.4" height="10.6" rx="1.8" fill={color} />
      <Path d="M8.8 10.4 11.4 4.4a2.1 2.1 0 0 1 3.85 1.25l-.45 3.35h3.5a2.7 2.7 0 0 1 2.65 3.2l-1.15 5.9a2.8 2.8 0 0 1-2.75 2.3H10.5a1.8 1.8 0 0 1-1.8-1.8v-8.2Z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M7.5 10.8V19a1.5 1.5 0 0 1-1.5 1.5H4.8A1.3 1.3 0 0 1 3.5 19.2v-7.1a1.3 1.3 0 0 1 1.3-1.3h2.7Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M7.5 10.8 11 4.6a1.9 1.9 0 0 1 3.5 1.1l-.5 3.6h4.1a2.4 2.4 0 0 1 2.35 2.85l-1.15 5.8a2.5 2.5 0 0 1-2.45 2H9.5a2 2 0 0 1-2-2v-7.15Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): thumb-dislike — Dislike */
export function ArlenDislikeIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3" y="3.2" width="4.4" height="10.6" rx="1.8" fill={color} />
      <Path d="M8.8 13.6 11.4 19.6a2.1 2.1 0 0 0 3.85-1.25l-.45-3.35h3.5a2.7 2.7 0 0 0 2.65-3.2l-1.15-5.9a2.8 2.8 0 0 0-2.75-2.3H10.5a1.8 1.8 0 0 0-1.8 1.8v8.2Z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M7.5 13.2V5A1.5 1.5 0 0 0 6 3.5H4.8A1.3 1.3 0 0 0 3.5 4.8v7.1a1.3 1.3 0 0 0 1.3 1.3h2.7Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M7.5 13.2 11 19.4a1.9 1.9 0 0 0 3.5-1.1l-.5-3.6h4.1a2.4 2.4 0 0 0 2.35-2.85l-1.15-5.8a2.5 2.5 0 0 0-2.45-2H9.5a2 2 0 0 0-2 2v7.15Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): regenerate-sync — Regenerate */
export function ArlenRefreshIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="9" fill={color} />
      <Path d="M16.2 11.5a4.3 4.3 0 0 0-7.5-2.6l-.9.9M7.8 7.5v2.3h2.3M7.8 12.5a4.3 4.3 0 0 0 7.5 2.6l.9-.9M16.2 16.5v-2.3h-2.3" fill="none" stroke={cutout} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M19.5 11.5a7.5 7.5 0 0 0-13.2-4.8L4.5 8.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M4.5 4.8v3.7h3.7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M4.5 12.5a7.5 7.5 0 0 0 13.2 4.8l1.8-1.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M19.5 19.2v-3.7h-3.7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): share-out — Share Chat */
export function ArlenShareIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M4.5 13.5a1 1 0 0 1 2 0V17a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-3.5a1 1 0 1 1 2 0V17a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3v-3.5Z" fill={color} />
      <Path d="M12 3.6a1 1 0 0 1 .7.3l4 4a1 1 0 0 1-1.4 1.4L13 7v7.5a1 1 0 1 1-2 0V7L8.7 9.3a1 1 0 0 1-1.4-1.4l4-4a1 1 0 0 1 .7-.3Z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M5 13.5V17a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 17v-3.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 14V4.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m8.5 8 3.5-3.5L15.5 8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): pin-tack — Pin Chat */
export function ArlenPinIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M14.2 3.8a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4l-1.3 1.3-2.1-.6-2.9 2.9.6 2.6a1 1 0 0 1-.26.92l-.9.9a1 1 0 0 1-1.41 0l-6.1-6.1a1 1 0 0 1 0-1.41l.9-.9a1 1 0 0 1 .92-.26l2.6.6 2.9-2.9-.6-2.1 1.65-1.95Z" fill={color} />
      <Path d="M9.7 14.3 5 19" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="m14.2 4.3 5.5 5.5-1.3 1.3-2-.6-3.1 3.1.6 2.5-1.2 1.2-6-6 1.2-1.2 2.5.6 3.1-3.1-.6-2 1.3-1.3Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9.7 14.3 5 19" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): archive-box — Archive Box */
export function ArlenArchiveIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3" y="4" width="18" height="4.8" rx="2" fill={color} />
      <Path d="M4.8 10.3h14.4v7.2a3 3 0 0 1-3 3H7.8a3 3 0 0 1-3-3v-7.2Z" fill={color} />
      <Path d="M9.8 14.2h4.4" fill="none" stroke={cutout} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3.5" y="4.5" width="17" height="4.5" rx="1.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M5 9v8.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V9" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M10 13.5h4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): delete-trash — Delete Bin */
export function ArlenTrashIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M9 6.5V5.2A1.7 1.7 0 0 1 10.7 3.5h2.6A1.7 1.7 0 0 1 15 5.2v1.3h4a1 1 0 1 1 0 2H5a1 1 0 1 1 0-2h4Z" fill={color} />
      <Path d="M6.5 9.8h11l-.7 8.1a2.6 2.6 0 0 1-2.6 2.4H9.8a2.6 2.6 0 0 1-2.6-2.4l-.7-8.1Z" fill={color} />
      <Path d="M10.3 12.5v4.2M13.7 12.5v4.2" fill="none" stroke={cutout} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M4.5 7h15" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9 7V5.2A1.7 1.7 0 0 1 10.7 3.5h2.6A1.7 1.7 0 0 1 15 5.2V7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M6.5 7l.8 10.8A2.5 2.5 0 0 0 9.8 20h4.4a2.5 2.5 0 0 0 2.5-2.2L17.5 7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M10.2 11.2v4.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M13.8 11.2v4.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): lock-chat — Lock Chat */
export function ArlenLockIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M8.2 10.5V7.8a3.8 3.8 0 1 1 7.6 0v2.7" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x="4.5" y="10" width="15" height="10.8" rx="3.4" fill={color} />
      <Circle cx="12" cy="15.4" r="1.45" fill={cutout} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="5" y="10.5" width="14" height="10" rx="3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8.2 10.5V7.8a3.8 3.8 0 1 1 7.6 0v2.7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="12" cy="15.5" r="1.2" fill={color} />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): branch-chat — Branch Chat */
export function ArlenGitBranchIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M7 8.5v7M17.5 11v1a5 5 0 0 1-5 5H9.2" fill="none" stroke={color} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="7" cy="6.5" r="3" fill={color} />
      <Circle cx="7" cy="17.5" r="3" fill={color} />
      <Circle cx="17.5" cy="9" r="3" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="7" cy="6.5" r="2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="7" cy="17.5" r="2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="17.5" cy="9" r="2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M7 9v6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M17.5 11.5v.5a5 5 0 0 1-5 5H9.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): dots-more — More (3 Dots) */
export function ArlenMoreIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="5.5" cy="12" r="2.2" fill={color} />
      <Circle cx="12" cy="12" r="2.2" fill={color} />
      <Circle cx="18.5" cy="12" r="2.2" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="5.5" cy="12" r="1.75" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="12" cy="12" r="1.75" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="18.5" cy="12" r="1.75" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}

/** Arlen pack (AI & Companion): twin-sparks — Twin Sparks */
export function ArlenSparkIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M10.5 2.8c.75 4.6 2.6 6.45 7.2 7.2-4.6.75-6.45 2.6-7.2 7.2-.75-4.6-2.6-6.45-7.2-7.2 4.6-.75 6.45-2.6 7.2-7.2Z" fill={color} />
      <Path d="M18.2 14c.4 2.05 1.25 2.9 3.3 3.3-2.05.4-2.9 1.25-3.3 3.3-.4-2.05-1.25-2.9-3.3-3.3 2.05-.4 2.9-1.25 3.3-3.3Z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M10.5 3.5c.7 4.2 2.3 5.8 6.5 6.5-4.2.7-5.8 2.3-6.5 6.5-.7-4.2-2.3-5.8-6.5-6.5 4.2-.7 5.8-2.3 6.5-6.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M18 14.5c.35 1.8 1.15 2.6 2.95 2.95-1.8.35-2.6 1.15-2.95 2.95-.35-1.8-1.15-2.6-2.95-2.95 1.8-.35 2.6-1.15 2.95-2.95Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Home & Hub): compass-star — North Compass */
export function ArlenCompassIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="9.2" fill={color} />
      <Path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z" fill={cutout} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="m15.3 8.7-1.9 4.7-4.7 1.9 1.9-4.7 4.7-1.9Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Tools & Agents): lab-flask — AI Lab Flask */
export function ArlenFlaskIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M9 3.5a1 1 0 0 0 0 2h.5v3.2L4.9 16.2A3 3 0 0 0 7.45 20.5h9.1a3 3 0 0 0 2.55-4.3l-4.6-7.5V5.5h.5a1 1 0 1 0 0-2H9Z" fill={color} />
      <Circle cx="10.5" cy="16" r="1.2" fill={cutout} />
      <Circle cx="14" cy="14" r=".95" fill={cutout} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M9 4h6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M10 4v4.8L5.3 16.5A2.5 2.5 0 0 0 7.45 20h9.1a2.5 2.5 0 0 0 2.15-3.5L14 8.8V4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M7.5 15h9" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Tools & Agents): bento-apps — Bento Apps */
export function ArlenGridIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3.5" y="3.5" width="7.8" height="17" rx="2.8" fill={color} />
      <Rect x="13.5" y="3.5" width="7" height="7.8" rx="2.6" fill={color} />
      <Rect x="13.5" y="13.3" width="7" height="7.2" rx="2.6" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="4" y="4" width="7" height="16" rx="2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x="14" y="4" width="6" height="7" rx="2.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x="14" y="13.5" width="6" height="6.5" rx="2.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (AI & Companion): ghost-chat — Ghost Mode (anonymous ghost chat) */
export function ArlenGhostChatIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 3a8 8 0 0 0-8 8v8.5a1 1 0 0 0 1.56.83l1.79-1.22 1.78 1.22a1 1 0 0 0 1.14 0L12 19.12l1.73 1.21a1 1 0 0 0 1.14 0l1.78-1.22 1.79 1.22A1 1 0 0 0 20 19.5V11a8 8 0 0 0-8-8Z" fill={color} />
      <Circle cx="9.5" cy="10.5" r="1.25" fill={cutout} />
      <Circle cx="14.5" cy="10.5" r="1.25" fill={cutout} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M5 19.5V11a7 7 0 0 1 14 0v8.5l-2.3-1.6-2.35 1.6L12 17.9l-2.35 1.6-2.35-1.6L5 19.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="9.5" cy="10.5" r="1" fill={color} />
      <Circle cx="14.5" cy="10.5" r="1" fill={color} />
    </Svg>
  );
}

/** Arlen pack (AI & Companion): orbit-orb — Orbiting Orb */
export function ArlenOrbitIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="6" fill={color} />
      <Path d="M19 7.8c1.9.4 3 1.2 3 2.2 0 2.1-4.5 3.8-10 3.8S2 12.1 2 10c0-1.1 1.2-2.1 3.2-2.8" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="19.2" cy="5.5" r="1.75" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="5.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M18.6 7.4c2.1.3 3.4 1.3 3.4 2.6 0 2.2-4.5 4-10 4s-10-1.8-10-4c0-1.3 1.4-2.4 3.6-3.1" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="19" cy="6" r="1.5" fill={color} />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): share-nodes — Share Nodes */
export function ArlenShareNodesIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="m8.5 11 7-3.8M8.5 13l7 3.8" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="17.5" cy="6" r="3" fill={color} />
      <Circle cx="6.5" cy="12" r="3" fill={color} />
      <Circle cx="17.5" cy="18" r="3" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="17.5" cy="6" r="2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="6.5" cy="12" r="2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="17.5" cy="18" r="2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="m8.7 10.8 6.6-3.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m8.7 13.2 6.6 3.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): report-flag — Report Flag */
export function ArlenReportFlagIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M5.5 20.5V5.2" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M5.5 5.4c2.3-1.3 4.5-1.3 6.8 0 2.2 1.25 4.4 1.25 6.7 0a.9.9 0 0 1 1.35.78v8.2a1.1 1.1 0 0 1-.55.95c-2.3 1.3-4.6 1.3-7 0-2.3-1.25-4.5-1.25-6.8 0a.7.7 0 0 1-1-.62V6.1c0-.3.17-.56.5-.7Z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M5.5 20.5V5.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M5.5 5.8c2.2-1.2 4.3-1.2 6.5 0s4.3 1.2 6.5 0v8.5c-2.2 1.2-4.3 1.2-6.5 0s-4.3-1.2-6.5 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): new-chat-bubble — New Chat Bubble */
export function ArlenNewChatBubbleIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 3.5C7.03 3.5 3 7.08 3 11.5c0 1.85.7 3.55 1.9 4.92l-1.15 3.3a.6.6 0 0 0 .74.76l3.7-1.02c1.18.5 2.48.79 3.81.79 4.97 0 9-3.58 9-8S16.97 3.5 12 3.5Z" fill={color} />
      <Path d="M12 8.7v5.6M9.2 11.5h5.6" fill="none" stroke={cutout} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 4c4.7 0 8.5 3.35 8.5 7.5S16.7 19 12 19c-1.35 0-2.63-.28-3.77-.78L4.3 19.5l1.1-3.15A7.05 7.05 0 0 1 3.5 11.5C3.5 7.35 7.3 4 12 4Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 8.8v5.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9.3 11.5h5.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): dots-vertical — More Vertical */
export function ArlenDotsVerticalIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="5.5" r="2.2" fill={color} />
      <Circle cx="12" cy="12" r="2.2" fill={color} />
      <Circle cx="12" cy="18.5" r="2.2" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="5.5" r="1.75" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="12" cy="12" r="1.75" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="12" cy="18.5" r="1.75" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}

/** Arlen pack (Actions & Feedback): arrow-right — Arrow Right */
export function ArlenArrowRightIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="9" fill={color} />
      <Path d="M8.5 12h7m-3-3.2 3.3 3.2-3.3 3.2" fill="none" stroke={cutout} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M5 12h14" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m13.5 6.5 5.5 5.5-5.5 5.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): spark-search — AI Search */
export function ArlenSparkSearchIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="11" cy="11" r="7.2" fill={color} />
      <Path d="m16.2 16.2 3.8 3.8" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M11 8c.3 1.55 1 2.25 2.55 2.55-1.55.3-2.25 1-2.55 2.55-.3-1.55-1-2.25-2.55-2.55 1.55-.3 2.25-1 2.55-2.55Z" fill={cutout} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="11" cy="11" r="6.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="m16 16 4 4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M11 8.4c.26 1.35.9 2 2.25 2.25-1.35.26-2 .9-2.25 2.25-.26-1.35-.9-2-2.25-2.25 1.35-.26 2-.9 2.25-2.25Z" fill={color} />
    </Svg>
  );
}

/** Arlen pack (General & Chat): plus-attach — Quick Add */
export function ArlenPlusCircleIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="9" fill={color} />
      <Path d="M12 8.2v7.6M8.2 12h7.6" fill="none" stroke={cutout} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M12 8.2v7.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8.2 12h7.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (General & Chat): send-arrow — Send Prompt */
export function ArlenSendCircleIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="9" fill={color} />
      <Path d="M12 15.8V8.4m-3.4 3.2L12 8.2l3.4 3.4" fill="none" stroke={cutout} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M12 15.8V8.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m8.6 11.4 3.4-3.4 3.4 3.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (AI & Companion): thought-bubble — Dream Bubble */
export function ArlenThoughtBubbleIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M8.5 17.2h7.3a4.9 4.9 0 0 0 .7-9.75 6.2 6.2 0 0 0-11.8 1.5A4.2 4.2 0 0 0 8.5 17.2Z" fill={color} />
      <Circle cx="7.5" cy="19.8" r="1.6" fill={color} />
      <Circle cx="4.3" cy="21.3" r="1" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M8.5 16.5h7.3a4.2 4.2 0 0 0 .5-8.37A5.5 5.5 0 0 0 5.6 9.5 3.5 3.5 0 0 0 8.5 16.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="7.5" cy="19.5" r="1.25" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="4.5" cy="21" r=".75" fill={color} />
    </Svg>
  );
}

/** Arlen pack (AI & Companion): constellation — Memory Nodes */
export function ArlenConstellationIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M7.5 14.2 11.6 7.8M13.5 7.8 17 13.5M8.5 15.3 16 15" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="6.5" cy="15.5" r="3.1" fill={color} />
      <Circle cx="12.5" cy="6.5" r="3.1" fill={color} />
      <Circle cx="18" cy="15" r="3.1" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="6.5" cy="15.5" r="2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="12.5" cy="6.5" r="2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="18" cy="15" r="2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M8 13.4 11 8.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M14 8.6 16.7 12.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9 15.4 15.5 15.1" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Home & Hub): spark-home — Spark Sanctuary */
export function ArlenSparkHomeIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M10.4 4.6a2.5 2.5 0 0 1 3.2 0l6.4 5.3a2.5 2.5 0 0 1 .9 1.9V18a3 3 0 0 1-3 3H6.1a3 3 0 0 1-3-3v-6.2a2.5 2.5 0 0 1 .9-1.9l6.4-5.3Z" fill={color} />
      <Path d="M12 10.3c.38 1.7 1.25 2.57 2.95 2.95-1.7.38-2.57 1.25-2.95 2.95-.38-1.7-1.25-2.57-2.95-2.95 1.7-.38 2.57-1.25 2.95-2.95Z" fill={cutout} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M4.5 10.6 10.7 5.4a2 2 0 0 1 2.6 0l6.2 5.2a2 2 0 0 1 .7 1.5V18a2.5 2.5 0 0 1-2.5 2.5H6.3A2.5 2.5 0 0 1 3.8 18v-5.9a2 2 0 0 1 .7-1.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 10.5c.35 1.55 1.15 2.35 2.7 2.7-1.55.35-2.35 1.15-2.7 2.7-.35-1.55-1.15-2.35-2.7-2.7 1.55-.35 2.35-1.15 2.7-2.7Z" fill={color} />
    </Svg>
  );
}

/** Arlen pack (Home & Hub): portal-arch — Portal Arch */
export function ArlenPortalArchIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 3.5A7.5 7.5 0 0 0 4.5 11v8.5a1 1 0 0 0 1 1H9v-6.8a3 3 0 1 1 6 0v6.8h3.5a1 1 0 0 0 1-1V11A7.5 7.5 0 0 0 12 3.5Z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M5 20V11a7 7 0 0 1 14 0v9" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M3.5 20h17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9.5 20v-6.5a2.5 2.5 0 0 1 5 0V20" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Create & Media): magic-canvas — Magic Canvas */
export function ArlenMagicCanvasIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3.8" y="5.2" width="15" height="15" rx="3.6" fill={color} />
      <Path d="m6.2 17 3.8-3.8a1.6 1.6 0 0 1 2.3 0l4 4" fill="none" stroke={cutout} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M18.6 2.5c.4 2.05 1.25 2.9 3.3 3.3-2.05.4-2.9 1.25-3.3 3.3-.4-2.05-1.25-2.9-3.3-3.3 2.05-.4 2.9-1.25 3.3-3.3Z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12.5 4.5H7.5a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3v-5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m5 16.5 4.2-4.2a1.8 1.8 0 0 1 2.6 0l4.7 4.7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M18 3.2c.35 1.8 1.15 2.6 2.95 2.95-1.8.35-2.6 1.15-2.95 2.95-.35-1.8-1.15-2.6-2.95-2.95 1.8-.35 2.6-1.15 2.95-2.95Z" fill={color} />
    </Svg>
  );
}

/** Arlen pack (Create & Media): origami-plane — Origami Craft */
export function ArlenOrigamiPlaneIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M20.4 4.2a1.2 1.2 0 0 0-1.45-1.45L3.6 8.3c-1.1.4-1 2 .1 2.35l5.4 1.75 1.75 5.4c.35 1.1 1.95 1.2 2.35.1l5.55-15.35Z" transform="translate(0 1.4)" fill={color} />
      <Path d="m9.8 14.3 4.8-4.8" fill="none" stroke={cutout} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M20.2 4.6 3.8 10.6c-.9.3-.8 1.6.1 1.9l5.5 1.8 1.8 5.5c.3.9 1.6 1 1.9.1l6-16.4c.3-.8-.5-1.6-1.3-1.3Z" transform="translate(0 0.8)" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m9.4 15.1 4.8-4.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Create & Media): creative-palette — Studio Palette */
export function ArlenCreativePaletteIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 3a9 9 0 0 0 0 18c1.5 0 2.6-1.1 2.6-2.5 0-.6-.2-1.1-.5-1.5-.2-.2-.3-.5-.3-.8 0-.6.5-1.1 1.2-1.1H17a4 4 0 0 0 4-4C21 6.3 17 3 12 3Z" fill={color} />
      <Circle cx="7.6" cy="11.6" r="1.35" fill={cutout} />
      <Circle cx="10.2" cy="7.7" r="1.35" fill={cutout} />
      <Circle cx="14.8" cy="8.2" r="1.35" fill={cutout} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1 .8-1.9 1.9-1.9H17a3.5 3.5 0 0 0 3.5-3.5C20.5 6.4 16.7 3.5 12 3.5Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="7.8" cy="11.5" r="1" fill={color} />
      <Circle cx="10.2" cy="7.8" r="1" fill={color} />
      <Circle cx="14.5" cy="8.2" r="1" fill={color} />
    </Svg>
  );
}

/** Arlen pack (Create & Media): magic-wand — Prompt Wand */
export function ArlenMagicWandIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="2.5" y="13" width="14.5" height="3.6" rx="1.8" transform="rotate(-45 9.75 14.8)" fill={color} />
      <Path d="M17.2 3c.35 1.8 1.15 2.6 2.95 2.95-1.8.35-2.6 1.15-2.95 2.95-.35-1.8-1.15-2.6-2.95-2.95 1.8-.35 2.6-1.15 2.95-2.95Z" fill={color} />
      <Circle cx="19.5" cy="12" r="1.3" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="m4.5 19.5 10-10" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m11.5 9.5 3 3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M16.5 4v2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M20 7.5h-2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M18.5 11.5 17 10" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12.5 5.5 14 7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen pack (Tools & Agents): time-capsule — Time Capsule */
export function ArlenTimeCapsuleIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#FFFFFF', style }: ArlenIconProps) {
  const cutout = resolveCutout(color, pillColor);
  if (filled) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="9" fill={color} />
      <Path d="M12 7.5v4.5l3 1.8" fill="none" stroke={cutout} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M4.2 11A8 8 0 1 1 6.4 17.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M4 6.5V11h4.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 8v4l2.8 1.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: bare 2px rounded send arrow (used inside composer darkCircle without outer ring) */
export function ArlenSendIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 19V5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m6 11 6-6 6 6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: bare 2px rounded plus mark (used inside pills and circular buttons) */
export function ArlenPlusIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="M12 5v14M5 12h14" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: crisp 2px rounded disclosure chevron right (rows and trace toggles) */
export function ArlenChevronRightIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="m9.5 5 6.5 7-6.5 7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: menu-2 */
export function ArlenMenuIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path  d={"M4 7h16M4 12h12M4 17h16"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: agent */
export function ArlenAgentIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Rect  x={"4"} y={"6"} width={"16"} height={"14"} rx={"4"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path  d={"M12 3v3M9.5 11.5h.01M14.5 11.5h.01M9.5 15.5h5"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: settings */
export function ArlenSettingsIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path  d={"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle  cx={"12"} cy={"12"} r={"3"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenUserIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Circle  cx={"12"} cy={"8"} r={"3.6"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path  d={"M4.5 20.2c1.3-3.4 4.1-5.2 7.5-5.2s6.2 1.8 7.5 5.2"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenMonitorIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Rect  x={"3"} y={"4"} width={"18"} height={"12"} rx={"2"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path  d={"M12 16v3M8.5 21h7"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenFilterIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="M4.5 5.5h15l-5.6 6.8v5.2l-3.8 1.5v-6.7z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenCheckCircleIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Circle  cx={"12"} cy={"12"} r={"8.5"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path  d={"M8.5 12.3l2.4 2.4 4.6-5"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenCloseCircleIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Circle  cx={"12"} cy={"12"} r={"8.5"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path  d={"M9.2 9.2l5.6 5.6m0-5.6l-5.6 5.6"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: calendar */
export function ArlenCalendarIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#F2F2F2', style }: ArlenIconProps) {
  if (filled) {
    const cutout = resolveCutout(color, pillColor);
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
        <Rect x="3.5" y="5" width="17" height="15.5" rx="3" fill={color} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M8.2 3v3.5M15.8 3v3.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M3.5 10h17" stroke={cutout} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx="8.2" cy="13.8" r="1.05" fill={cutout} />
        <Circle cx="12" cy="13.8" r="1.05" fill={cutout} />
        <Circle cx="15.8" cy="13.8" r="1.05" fill={cutout} />
        <Circle cx="8.2" cy="17.2" r="1.05" fill={cutout} />
        <Circle cx="12" cy="17.2" r="1.05" fill={cutout} />
        <Circle cx="15.8" cy="17.2" r="1.05" fill={cutout} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3.5" y="5" width="17" height="15.5" rx="3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8.2 3v3.5M15.8 3v3.5M3.5 10h17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="8.2" cy="13.8" r="1.05" fill={color} />
      <Circle cx="12" cy="13.8" r="1.05" fill={color} />
      <Circle cx="15.8" cy="13.8" r="1.05" fill={color} />
      <Circle cx="8.2" cy="17.2" r="1.05" fill={color} />
      <Circle cx="12" cy="17.2" r="1.05" fill={color} />
      <Circle cx="15.8" cy="17.2" r="1.05" fill={color} />
    </Svg>
  );
}

/** Arlen: code */
export function ArlenCodeIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path  d={"m8 8-4.5 4L8 16M16 8l4.5 4L16 16M13.5 5.5l-3 13"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: workflow */
export function ArlenWorkflowIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x={"3.5"} y={"4"} width={"6"} height={"6"} rx={"1.8"} fill={filled ? color : 'none'} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={"14.5"} y={"14"} width={"6"} height={"6"} rx={"1.8"} fill={filled ? color : 'none'} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={"M9.5 7h4a3.5 3.5 0 0 1 3.5 3.5V14M6.5 10v4a3 3 0 0 0 3 3h5"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: compact paired thumbs up + down (ChatGPT feedback toggle) */
export function ArlenFeedbackPairIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path
        d="M4.2 8.2V13.4c0 .7.5 1.2 1.2 1.2h6.4c.8 0 1.4-.5 1.6-1.3l.8-3.2c.2-.9-.4-1.7-1.3-1.7H10.5l.6-2.8c.2-.8-.3-1.5-1.1-1.5-.4 0-.8.2-1 .6L6.6 8.2H4.2z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M19.8 15.8v-5.2c0-.7-.5-1.2-1.2-1.2h-4.9c-.8 0-1.4.5-1.6 1.3l-.8 3.2c-.2.9.4 1.7 1.3 1.7H15l-.6 2.8c-.2.8.3 1.5 1.1 1.5.4 0 .8-.2 1-.6l2.4-3.5h.9z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Arlen: volume */
export function ArlenVolumeIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path
        d="M5 10.2h3.2l4.3-3.4v10.4l-4.3-3.4H5a1 1 0 0 1-1-1v-1.6a1 1 0 0 1 1-1z"
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M15.8 9.3a3.6 3.6 0 0 1 0 5.4M18.2 7.2a6.4 6.4 0 0 1 0 9.6"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Arlen: close */
export function ArlenCloseIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path  d={"M6 6l12 12M18 6 6 18"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: stop — one filled rounded square (reads inside the send button) */
export function ArlenStopIcon({ size = 24, color = '#101010', style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="6" y="6" width="12" height="12" rx="3.2" fill={color} />
    </Svg>
  );
}

/** Arlen: custom, Arlen stroke style */
export function ArlenChevronDownIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="m6 9.5 6 6 6-6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: custom, Arlen stroke style */
export function ArlenCheckIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="m5 12.5 4.5 4.5L19 7.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: play */
export function ArlenPlayIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="M7.5 5.5 18.5 12l-11 6.5z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: pause */
export function ArlenPauseIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Rect x="6" y="5" width="4" height="14" rx="1.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x="14" y="5" width="4" height="14" rx="1.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: globe */
export function ArlenGlobeIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Ellipse cx="12" cy="12" rx="3.8" ry="8.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M3.8 9.5h16.4M3.8 14.5h16.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: list */
export function ArlenListIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: cloud */
export function ArlenCloudIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="M7.5 18.5h9.2a3.8 3.8 0 0 0 .5-7.6A5.2 5.2 0 0 0 7 9.8a4.2 4.2 0 0 0 .5 8.7z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: scan */
export function ArlenScanIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="M4.5 8.5V6a1.5 1.5 0 0 1 1.5-1.5h2.5M15.5 4.5H18A1.5 1.5 0 0 1 19.5 6v2.5M19.5 15.5V18a1.5 1.5 0 0 1-1.5 1.5h-2.5M8.5 19.5H6A1.5 1.5 0 0 1 4.5 18v-2.5M4 12h16" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: bell */
export function ArlenBellIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="M6.5 10.5a5.5 5.5 0 0 1 11 0c0 4.5 1.8 5.8 2 6.2H4.5c.2-.4 2-1.7 2-6.2zM10 19.5a2.2 2.2 0 0 0 4 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: sliders */
export function ArlenSlidersIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="M4 7h6M14 7h6M4 12h10M18 12h2M4 17h4M12 17h8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="12" cy="7" r="2" stroke={color} strokeWidth={strokeWidth} />
      <Circle cx="16" cy="12" r="2" stroke={color} strokeWidth={strokeWidth} />
      <Circle cx="10" cy="17" r="2" stroke={color} strokeWidth={strokeWidth} />
    </Svg>
  );
}

/** Arlen: info */
export function ArlenInfoIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 11.2v4.8M12 8.2h.01" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: logout */
export function ArlenLogoutIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M9 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h3M15.5 16l4-4-4-4M19.5 12H9.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: shield */
export function ArlenShieldIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="M12 3.5 5 6.5v5.3c0 4.2 3 7.5 7 8.7 4-1.2 7-4.5 7-8.7V6.5z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m9.2 12.2 2 2 3.8-4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: key */
export function ArlenKeyIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Circle cx="8.2" cy="15.5" r="4.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m11.3 12.5 7.5-7.5M16 7.8l2.2 2.2M18.2 5.6l2 2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: database */
export function ArlenDatabaseIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Ellipse cx="12" cy="6.5" rx="7.5" ry="2.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M4.5 6.5v11c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-11M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: cpu */
export function ArlenCpuIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Rect x="6.5" y="6.5" width="11" height="11" rx="2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x="10" y="10" width="4" height="4" rx="0.8" stroke={color} strokeWidth={strokeWidth} />
      <Path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: bug */
export function ArlenBugIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Rect x="7.5" y="7.5" width="9" height="11" rx="4.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9.5 7.5a2.5 2.5 0 0 1 5 0M4 10.5l3.5 1.5M20 10.5l-3.5 1.5M4 16l3.5-1.5M20 16l-3.5-1.5M12 11v7.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: gauge */
export function ArlenGaugeIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="M5.2 17.5a8.5 8.5 0 1 1 13.6 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m12 13.5 3.6-3.6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="12" cy="14" r="1.4" stroke={color} strokeWidth={strokeWidth} />
    </Svg>
  );
}

/** Arlen: award */
export function ArlenAwardIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Circle cx="12" cy="9.5" r="5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m9.2 13.8-1.2 6.7 4-2.2 4 2.2-1.2-6.7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: vibrate */
export function ArlenVibrateIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Rect x="8.5" y="5" width="7" height="14" rx="1.8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M4.5 9v6M19.5 9v6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: rocket */
export function ArlenRocketIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="M14.5 4.5c3 0 5 2 5 5 0 3.5-3.2 7.2-6.8 9.2l-3.2-3.2c2-3.6 5.7-6.8 5-11z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9.5 14.5 6 18M9 10.5l-3.5.5 2-3M13.5 15l-.5 3.5 3-2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="14.2" cy="9.8" r="1.2" stroke={color} strokeWidth={strokeWidth} />
    </Svg>
  );
}

/** Arlen: book */
export function ArlenBookIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path d="M4.5 6.5A2.5 2.5 0 0 1 7 4h11.5v15H7a2.5 2.5 0 0 0-2.5 2.5z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M7 15.5h11.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: briefcase */
export function ArlenBriefcaseIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Rect x="3.5" y="7.5" width="17" height="12" rx="2.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9 7.5v-2a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5v2M3.5 12.5h17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: sort lines (3 centered decreasing-width horizontal bars) */
export function ArlenSortLinesIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path
        d="M3.5 7h17M6 12h12M8.2 17h7.6"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Arlen: download arrow into tray */
export function ArlenDownloadIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path
        d="M12 4.5v10.5m-4-3.8 4 4 4-4M5 17v1.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V17"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Arlen: stacked server units */
export function ArlenServerIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3.5" y="4" width="17" height="6.5" rx="2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x="3.5" y="13.5" width="17" height="6.5" rx="2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M6.8 7.25h.01M6.8 16.75h.01" stroke={color} strokeWidth={Math.max(strokeWidth, 2.2)} strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Core 16 — monochrome outline icons on a 24x24 grid, 2px round stroke,
 * centered and symmetric (iOS / SF Symbols style). Render at 24px (20px
 * compact) inside 44px hit targets. `color` follows the Arlen theme: pass a
 * theme color, or `currentColor` on web where CSS color cascades.
 */
export function ArlenStarIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 3.8l2.5 5.1 5.6.8-4.05 3.95.95 5.55L12 16.7l-5 2.5.95-5.55L3.9 9.7l5.6-.8z" fill={filled ? color : 'none'} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenHeartIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 20.3C6 16.5 3 13.2 3 9.6 3 6.9 5 4.8 7.6 4.8c1.7 0 3.3.9 4.4 2.3 1.1-1.4 2.7-2.3 4.4-2.3 2.6 0 4.6 2.1 4.6 4.8 0 3.6-3 6.9-9 10.7z" fill={filled ? color : 'none'} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenBookmarkIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M7 3.5h10a1 1 0 0 1 1 1V20l-6-4-6 4V4.5a1 1 0 0 1 1-1z" fill={filled ? color : 'none'} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenEyeIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M3 12s3.2-6 9-6 9 6 9 6-3.2 6-9 6-9-6-9-6z" fill={filled ? color : 'none'} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="12" cy="12" r="3" fill={filled ? '#FFFFFF' : 'none'} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenEyeOffIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M3 12s3.2-6 9-6 9 6 9 6-3.2 6-9 6-9-6-9-6zM4 4l16 16" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="12" cy="12" r="3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenPencilIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M4 20l1-4L16.5 4.5a2.12 2.12 0 0 1 3 3L8 19zM14.5 6.5l3 3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenCameraIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3.5" y="7.5" width="17" height="12" rx="2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9 7.5 10.2 5h3.6L15 7.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="12" cy="13.5" r="3.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenMailIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#F2F2F2', style }: ArlenIconProps) {
  if (filled) {
    const cutout = resolveCutout(color, pillColor);
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
        <Rect x="3" y="5" width="18" height="14" rx="3" fill={color} />
        <Path d="M4.5 7.5 12 13l7.5-5.5" stroke={cutout} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3.5" y="5.5" width="17" height="13" rx="2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M4.5 7.5 12 13l7.5-5.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenMapPinIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M12 20.5S5.5 15 5.5 10a6.5 6.5 0 0 1 13 0c0 5-6.5 10.5-6.5 10.5z" fill={filled ? color : 'none'} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="12" cy="10" r="2.4" fill={filled ? '#FFFFFF' : 'none'} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenPhoneIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M5 4h4l1.5 4.5L8 10a12 12 0 0 0 6 6l1.5-2.5L20 15v4a1.6 1.6 0 0 1-1.8 1.6C9.8 19.7 4.3 14.2 3.4 5.8A1.6 1.6 0 0 1 5 4z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenTagIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M4 4h7l9 9-7 7-9-9z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="8" cy="8" r="1.2" fill={color} />
    </Svg>
  );
}

export function ArlenMinusIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M5 12h14" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}

export function ArlenMoonIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" fill={filled ? color : 'none'} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ArlenSunIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Circle cx="12" cy="12" r="3.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Arlen: lightning bolt (Skills action) */
export function ArlenBoltIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} style={style}>
      <Path
        d="M13 3.5 5.5 13h5.5l-1 7.5L18.5 11H13V3.5z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Arlen: raised open hand outline (Needs input state) */
export function ArlenHandIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path
        d="M18 11.2V8.4a1.25 1.25 0 0 0-2.5 0v2.8M15.5 11.2V5.8a1.25 1.25 0 0 0-2.5 0v5.4M13 11.2V4.8a1.25 1.25 0 0 0-2.5 0v6.4M10.5 11.2V6.4a1.25 1.25 0 0 0-2.5 0v7.8"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M18 11.2v3.3a5.8 5.8 0 0 1-11.15 2.25L4.9 13.2a1.22 1.22 0 0 1 2.02-1.32L8 13.8"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Arlen: partial circular progress ring (Working state) */
export function ArlenWorkingIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, style }: ArlenIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path
        d="M12 4a8 8 0 1 0 8 8"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Arlen: friendly companion squircle face (Arlen Buddy mini-app) */
export function ArlenBuddyIcon({ size = 24, color = '#101010', strokeWidth = ARLEN_ICON_STROKE, filled = false, pillColor = '#F2F2F2', style }: ArlenIconProps) {
  if (filled) {
    const cutout = resolveCutout(color, pillColor);
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
        <Rect x="3.5" y="4.5" width="17" height="15" rx="6.5" fill={color} />
        <Circle cx="9.2" cy="11.2" r="1.2" fill={cutout} />
        <Circle cx="14.8" cy="11.2" r="1.2" fill={cutout} />
        <Path d="M9.4 14.8c1.5 1.3 3.7 1.3 5.2 0" stroke={cutout} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Rect x="3.5" y="4.5" width="17" height="15" rx="6.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="9.2" cy="11.2" r="1.15" fill={color} />
      <Circle cx="14.8" cy="11.2" r="1.15" fill={color} />
      <Path d="M9.4 14.8c1.5 1.3 3.7 1.3 5.2 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
