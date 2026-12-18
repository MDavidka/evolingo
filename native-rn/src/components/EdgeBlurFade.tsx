import React, { useMemo } from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from '../native/glassEffect';
import { LinearGradient } from 'react-native-linear-gradient';

interface EdgeBlurFadeProps {
  edge: 'top' | 'bottom';
  height: number;
  tint?: string;
  intensity?: number;
  /**
   * Fraction of the fade (counted from the anchored edge) that keeps the
   * full blur strength. Headers and composers pass the fraction their
   * chrome occupies, so scrolled text is fully dissolved behind them and
   * only the remaining tail fades out progressively.
   */
  solidFraction?: number;
  style?: StyleProp<ViewStyle>;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (clean.length !== 6) return `rgba(255, 255, 255, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const STRIP_STEPS = 10;

/**
 * Progressive edge blur + scrim fade that dissolves scrolled content behind
 * headers, tab bars, and floating composers without a sharp cut line.
 *
 * Native has no masked blur, so the falloff is built from anchored strips:
 * the strip nearest the edge blurs at full strength over the solid zone,
 * and each wider strip behind it blurs a step weaker, which reads as a
 * continuous blur ramp. The white scrim stays near-opaque across the solid
 * zone (so text behind a header never shows through sharp) and then decays
 * to transparent across the fade tail.
 */
export const EdgeBlurFade: React.FC<EdgeBlurFadeProps> = ({
  edge,
  height,
  tint = '#FFFFFF',
  intensity = 28,
  solidFraction = 0.55,
  style,
}) => {
  const isTop = edge === 'top';
  const solid = Math.min(0.9, Math.max(0.05, solidFraction));

  // Gradient stops counted from the anchored edge: near-opaque over the
  // solid zone, then a smooth decay through the tail.
  const edgeStops = useMemo(() => {
    const tailMid = solid + (1 - solid) * 0.55;
    const locations: Array<[number, number]> = [
      [0, 0.97],
      [solid * 0.82, 0.95],
      [solid, 0.9],
      [tailMid, 0.42],
      [1, 0],
    ];
    return locations;
  }, [solid]);

  const gradientColors = (
    isTop ? edgeStops : [...edgeStops].reverse().map(([loc, a]) => [1 - loc, a] as [number, number])
  ).map(([, alpha]) => alpha);
  const gradientLocations = (
    isTop ? edgeStops : [...edgeStops].reverse().map(([loc, a]) => [1 - loc, a] as [number, number])
  ).map(([loc]) => loc);

  // Native strips: widest (weakest) first, narrowest (full strength) last so
  // it paints on top. Duplicate pixel heights keep the strongest strip.
  const strips = useMemo(() => {
    const byHeight = new Map<number, number>();
    for (let i = 0; i <= STRIP_STEPS; i += 1) {
      const t = i / STRIP_STEPS;
      const fraction = 1 - t * (1 - solid);
      const factor = 0.28 + 0.72 * Math.pow(t, 1.35);
      const stripHeight = Math.max(2, Math.round(height * fraction));
      byHeight.set(stripHeight, Math.max(3, Math.round(intensity * factor)));
    }
    return [...byHeight.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([stripHeight, stripIntensity]) => ({ stripHeight, stripIntensity }));
  }, [height, intensity, solid]);

  const solidPct = Math.round(solid * 100);
  const webMaskStyle =
    Platform.OS === 'web'
      ? ({
          maskImage: isTop
            ? `linear-gradient(to bottom, #000 0%, #000 ${solidPct}%, transparent 100%)`
            : `linear-gradient(to top, #000 0%, #000 ${solidPct}%, transparent 100%)`,
          WebkitMaskImage: isTop
            ? `linear-gradient(to bottom, #000 0%, #000 ${solidPct}%, transparent 100%)`
            : `linear-gradient(to top, #000 0%, #000 ${solidPct}%, transparent 100%)`,
        } as unknown as ViewStyle)
      : undefined;

  const anchorEdge = isTop ? { top: 0 } : { bottom: 0 };

  return (
    <View
      pointerEvents="none"
      style={[
        styles.root,
        isTop ? styles.top : styles.bottom,
        { height },
        style,
      ]}
    >
      {Platform.OS === 'web' ? (
        <BlurView
          intensity={intensity}
          tint="light"
          style={[StyleSheet.absoluteFill, webMaskStyle]}
        />
      ) : (
        strips.map((strip, index) => (
          <BlurView
            key={`${strip.stripHeight}-${strip.stripIntensity}-${index}`}
            intensity={strip.stripIntensity}
            tint="light"
            style={[
              styles.nativeStrip,
              anchorEdge,
              { height: strip.stripHeight },
            ]}
          />
        ))
      )}
      <LinearGradient
        colors={
          gradientColors.map((alpha) => hexToRgba(tint, alpha)) as unknown as readonly [
            string,
            string,
            ...string[],
          ]
        }
        locations={gradientLocations as unknown as readonly [number, number, ...number[]]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 10,
  },
  top: {
    top: 0,
  },
  bottom: {
    bottom: 0,
  },
  nativeStrip: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
});
