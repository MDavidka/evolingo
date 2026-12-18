import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  UIManager,
  View,
} from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import { useReducedMotion } from 'react-native-reanimated';

const HAS_MASKED_VIEW =
  Platform.OS !== 'web' &&
  Boolean(
    typeof UIManager.getViewManagerConfig === 'function' &&
      UIManager.getViewManagerConfig('RNCMaskedView')
  );

type MaskedViewComponent = React.ComponentType<{
  maskElement: React.ReactElement;
  children?: React.ReactNode;
}>;

let NativeMaskedView: MaskedViewComponent | null = null;
if (HAS_MASKED_VIEW) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-masked-view/masked-view') as {
      default?: MaskedViewComponent;
    };
    NativeMaskedView = mod.default ?? (mod as unknown as MaskedViewComponent);
  } catch {
    NativeMaskedView = null;
  }
}

export interface TextShimmerProps {
  text: string;
  active?: boolean;
  duration?: number;
  baseColor?: string;
  highlightColor?: string;
  doneColor?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}

const webShimmerStyles =
  Platform.OS === 'web'
    ? StyleSheet.create({
        sweep$raw: {
          animationKeyframes: {
            '0%': { backgroundPositionX: '200%' },
            '100%': { backgroundPositionX: '-100%' },
          },
          animationDuration: '1650ms',
          animationTimingFunction: 'linear',
          animationIterationCount: 'infinite',
        } as unknown as TextStyle,
      })
    : null;

/**
 * TextShimmer
 * Pure typographic left-to-right highlight sweep across active status text.
 * Uses CSS backgroundClip on web and dynamically loaded MaskedView on native.
 */
export const TextShimmer: React.FC<TextShimmerProps> = React.memo(
  ({
    text,
    active = true,
    duration = 1650,
    baseColor = '#7A7A80',
    highlightColor = '#0A0A0C',
    doneColor,
    style,
    numberOfLines = 1,
  }) => {
    const reducedMotion = useReducedMotion();
    const [width, setWidth] = useState(0);
    const translateX = useRef(new Animated.Value(-1)).current;

    useEffect(() => {
      if (Platform.OS === 'web' || !NativeMaskedView || !active || reducedMotion || width === 0) {
        translateX.stopAnimation();
        return;
      }
      translateX.setValue(-1);
      const loop = Animated.loop(
        Animated.timing(translateX, {
          toValue: 1,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );
      loop.start();
      return () => loop.stop();
    }, [active, duration, width, translateX, reducedMotion]);

    const onLayout = (e: LayoutChangeEvent) => {
      const next = Math.ceil(e.nativeEvent.layout.width);
      if (next > 0 && next !== width) setWidth(next);
    };

    if (!active || reducedMotion) {
      const color = !active ? (doneColor ?? baseColor) : baseColor;
      return (
        <Text numberOfLines={numberOfLines} style={[styles.text, { color }, style]}>
          {text}
        </Text>
      );
    }

    if (Platform.OS === 'web') {
      const webDynamicStyle = {
        backgroundImage: `linear-gradient(90deg, ${baseColor} 20%, ${highlightColor} 50%, ${baseColor} 80%)`,
        backgroundSize: '250% 100%',
        backgroundClip: 'text',
        WebkitBackgroundClip: 'text',
        color: 'transparent',
        animationDuration: `${duration}ms`,
      } as unknown as TextStyle;

      return (
        <Text
          numberOfLines={numberOfLines}
          style={[styles.text, webShimmerStyles?.sweep$raw, webDynamicStyle, style]}
        >
          {text}
        </Text>
      );
    }

    if (!NativeMaskedView) {
      return (
        <TextShimmerFallback
          text={text}
          active={active}
          duration={duration}
          baseColor={baseColor}
          highlightColor={highlightColor}
          doneColor={doneColor}
          style={style}
          numberOfLines={numberOfLines}
        />
      );
    }

    const Masked = NativeMaskedView;
    const bandWidth = Math.max(width * 1.4, 120);
    const animatedX = translateX.interpolate({
      inputRange: [-1, 1],
      outputRange: [-bandWidth, bandWidth],
    });

    return (
      <View style={styles.container} onLayout={onLayout}>
        <Masked
          maskElement={
            <Text numberOfLines={numberOfLines} style={[styles.text, style]}>
              {text}
            </Text>
          }
        >
          <View style={{ backgroundColor: baseColor }}>
            <Text numberOfLines={numberOfLines} style={[styles.text, styles.hidden, style]}>
              {text}
            </Text>
            {width > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  { width: bandWidth, transform: [{ translateX: animatedX }] },
                ]}
              >
                <LinearGradient
                  colors={[baseColor, highlightColor, baseColor]}
                  locations={[0.2, 0.5, 0.8]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
            )}
          </View>
        </Masked>
      </View>
    );
  }
);

TextShimmer.displayName = 'TextShimmer';

/** Zero-native-dependency Animated opacity fallback */
export const TextShimmerFallback: React.FC<TextShimmerProps> = React.memo(
  ({
    text,
    active = true,
    duration = 1400,
    baseColor = '#7A7A80',
    doneColor,
    style,
    numberOfLines = 1,
  }) => {
    const reducedMotion = useReducedMotion();
    const opacity = useRef(new Animated.Value(0.45)).current;
    const useNative = Platform.OS !== 'web';

    useEffect(() => {
      if (!active || reducedMotion) {
        opacity.setValue(1);
        return;
      }
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, { toValue: 1, duration: duration / 2, useNativeDriver: useNative }),
          Animated.timing(opacity, { toValue: 0.42, duration: duration / 2, useNativeDriver: useNative }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }, [active, duration, opacity, reducedMotion, useNative]);

    return (
      <Animated.Text
        numberOfLines={numberOfLines}
        style={[
          styles.text,
          { color: active ? baseColor : (doneColor ?? baseColor), opacity },
          style,
        ]}
      >
        {text}
      </Animated.Text>
    );
  }
);

TextShimmerFallback.displayName = 'TextShimmerFallback';

const styles = StyleSheet.create({
  container: { alignSelf: 'flex-start', flexShrink: 1 },
  text: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '500',
    letterSpacing: -0.15,
    fontVariant: ['tabular-nums'],
  },
  hidden: { opacity: 0 },
});
