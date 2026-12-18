import { LinearGradient } from 'react-native-linear-gradient';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/**
 * Compact animated orb: a small gradient sphere with a breathing pulse and
 * an orbiting dot. It animates faster while work is running (downloading,
 * verifying, session running) and breathes gently when idle. Reduced motion
 * keeps it static. Purely decorative; the gradient is always visible, only
 * the motion depends on the animation loop.
 */
export const AnimatedOrb: React.FC<{ size?: number; active?: boolean }> = ({
  size = 72,
  active = false,
}) => {
  const pulse = useSharedValue(0);
  const spin = useSharedValue(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) {
      pulse.value = 0;
      spin.value = 0;
      return;
    }
    pulse.value = withRepeat(
      withTiming(1, { duration: active ? 850 : 2200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    spin.value = withRepeat(
      withTiming(1, { duration: active ? 2400 : 7000, easing: Easing.linear }),
      -1,
      false,
    );
  }, [active, pulse, reduceMotion, spin]);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * (active ? 0.1 : 0.045) }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));

  const radius = size / 2;
  const dotSize = Math.max(5, size * 0.09);

  return (
    <View
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ring,
          { width: size, height: size, borderRadius: radius },
          ringStyle,
        ]}
      >
        <View
          style={[
            styles.orbitDot,
            {
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              left: radius - dotSize / 2,
              top: -dotSize / 2,
            },
          ]}
        />
      </Animated.View>
      <Animated.View
        style={[
          styles.orb,
          { width: size, height: size, borderRadius: radius },
          orbStyle,
        ]}
      >
        <LinearGradient
          colors={['#FFB199', '#C77D63', '#7C6AAE', '#4A6FA5']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.highlight,
            {
              width: size * 0.4,
              height: size * 0.26,
              borderRadius: size * 0.13,
              left: size * 0.16,
              top: size * 0.12,
            },
          ]}
        />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  ring: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(28, 28, 31, 0.10)',
  },
  orbitDot: {
    position: 'absolute',
    backgroundColor: '#C77D63',
  },
  orb: {
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 5,
  },
  highlight: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.26)',
  },
});
