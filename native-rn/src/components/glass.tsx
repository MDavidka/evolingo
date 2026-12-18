import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';
import { BlurView } from '../native/glassEffect';
import {
  GlassContainer,
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from '../native/glassEffect';
import { EvoTheme } from '../theme/tokens';

type GlassSurfaceProps = ViewProps & {
  glassStyle?: 'clear' | 'regular';
  isInteractive?: boolean;
  /** Animate native style/tint changes instead of snapping. */
  glassAnimated?: boolean;
  colorScheme?: 'auto' | 'light' | 'dark';
  tintColor?: string;
  intensity?: number;
};

export const LIQUID_GLASS_AVAILABLE =
  Platform.OS === 'ios' &&
  isLiquidGlassAvailable() &&
  isGlassEffectAPIAvailable();

/** iOS Reduce Transparency: fall back to a near-opaque surface so text stays readable. */
function useReduceTransparency(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    let subscription: { remove?: () => void } | undefined;
    try {
      if (typeof AccessibilityInfo.isReduceTransparencyEnabled === 'function') {
        AccessibilityInfo.isReduceTransparencyEnabled()
          .then((value) => {
            if (alive) setReduced(value);
          })
          .catch(() => {});
      }
      if (typeof AccessibilityInfo.addEventListener === 'function') {
        subscription = AccessibilityInfo.addEventListener(
          'reduceTransparencyChanged',
          setReduced
        );
      }
    } catch {
      // Platform without the API (web): keep the material as-is.
    }
    return () => {
      alive = false;
      subscription?.remove?.();
    };
  }, []);
  return reduced;
}

/**
 * Real iOS 26 Liquid Glass material (`GlassView`) when available.
 * The system material draws its own refraction, specular edge and
 * shading, so no overlay gradients are layered on top. On older iOS,
 * Android and web this falls back to a frosted system blur.
 */
export function GlassSurface({
  glassStyle = 'regular',
  isInteractive = false,
  glassAnimated = false,
  colorScheme = 'light',
  tintColor,
  intensity = 32,
  style,
  children,
  ...rest
}: GlassSurfaceProps) {
  const reduceTransparency = useReduceTransparency();

  if (LIQUID_GLASS_AVAILABLE) {
    return (
      <GlassView
        glassEffectStyle={
          glassAnimated
            ? { style: glassStyle, animate: true, animationDuration: 0.25 }
            : glassStyle
        }
        isInteractive={isInteractive}
        colorScheme={colorScheme}
        tintColor={tintColor}
        style={[styles.liquidSurface, style] as StyleProp<ViewStyle>}
        {...rest}
      >
        {children}
      </GlassView>
    );
  }

  const fallbackOverlayColor = reduceTransparency
    ? colorScheme === 'dark'
      ? 'rgba(17, 17, 17, 0.98)'
      : 'rgba(255, 255, 255, 0.94)'
    : tintColor ?? (colorScheme === 'dark' ? 'rgba(17, 17, 17, 0.90)' : undefined);

  return (
    <BlurView
      intensity={reduceTransparency ? 0 : intensity}
      tint={colorScheme === 'dark' ? 'dark' : 'light'}
      style={
        [
          styles.fallbackSurface,
          colorScheme === 'dark' && styles.fallbackSurfaceDark,
          style,
        ] as StyleProp<ViewStyle>
      }
      {...rest}
    >
      {fallbackOverlayColor ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: fallbackOverlayColor }]}
        />
      ) : null}
      {children}
    </BlurView>
  );
}

interface GlassGroupProps extends ViewProps {
  /** Distance at which sibling glass elements start to blend together. */
  spacing?: number;
}

/**
 * Groups sibling Liquid Glass elements so they blend and morph like a
 * single material (iOS `GlassEffectContainer`). Plain layout view on
 * platforms without Liquid Glass.
 */
export function GlassGroup({ spacing = 16, style, children, ...rest }: GlassGroupProps) {
  if (LIQUID_GLASS_AVAILABLE) {
    return (
      <GlassContainer spacing={spacing} style={style} {...rest}>
        {children}
      </GlassContainer>
    );
  }
  return (
    <View style={style} {...rest}>
      {children}
    </View>
  );
}

interface GlassCircleButtonProps {
  size?: number;
  onPress?: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
}

export function GlassCircleButton({
  size = 44,
  onPress,
  accessibilityLabel,
  children,
}: GlassCircleButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={styles.circleHit}
    >
      <GlassSurface
        glassStyle="regular"
        isInteractive
        style={[
          styles.circle,
          { width: size, height: size, borderRadius: size / 2 },
        ]}
      >
        {children}
      </GlassSurface>
    </TouchableOpacity>
  );
}

interface GlassPillProps {
  style?: ViewProps['style'];
  isInteractive?: boolean;
  children: React.ReactNode;
}

export function GlassPill({ style, isInteractive = false, children }: GlassPillProps) {
  return (
    <GlassSurface
      glassStyle="regular"
      isInteractive={isInteractive}
      style={[styles.pill, style]}
    >
      {children}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  liquidSurface: {
    borderCurve: 'continuous',
  },
  fallbackSurface: {
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(28, 28, 31, 0.10)',
    overflow: 'hidden',
  },
  fallbackSurfaceDark: {
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  circleHit: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
});

export const GLASS_LINE = EvoTheme.colors.line;
