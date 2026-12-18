import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/**
 * The uploaded `arlen-thinking.svg` mark, rebuilt for React Native.
 *
 * react-native-svg cannot play the SVG's SMIL animations, so the same
 * 2-second loop is driven with Reanimated: the blue rounded square rotates
 * 0→12→90° (then holds), scales .82→.94→1.12→.96→.82, and its corner
 * radius morphs 11→11→4→7→11. Reduced motion shows one static frame.
 */
export const THINKING_BLUE = '#3562E8';
const SPLINE = Easing.bezier(0.4, 0, 0.2, 1);

export const ThinkingMark: React.FC<{ size?: number }> = ({ size = 36 }) => {
  const reducedMotion = useReducedMotion();
  const rotation = useSharedValue(0);
  const scale = useSharedValue(0.88);
  const radius = useSharedValue(9);

  useEffect(() => {
    if (reducedMotion) {
      rotation.value = 12;
      scale.value = 0.94;
      radius.value = 11;
      return;
    }
    // One 2s loop, mirroring the SMIL keyTimes/values in arlen-thinking.svg.
    rotation.value = withRepeat(
      withSequence(
        withTiming(12, { duration: 360, easing: SPLINE }),
        withTiming(90, { duration: 1200, easing: SPLINE }),
        withTiming(90, { duration: 440, easing: Easing.linear })
      ),
      -1,
      false
    );
    scale.value = withRepeat(
      withSequence(
        withTiming(0.94, { duration: 400, easing: Easing.linear }),
        withTiming(1.12, { duration: 400, easing: Easing.linear }),
        withTiming(0.96, { duration: 400, easing: Easing.linear }),
        withTiming(0.82, { duration: 400, easing: Easing.linear })
      ),
      -1,
      false
    );
    radius.value = withRepeat(
      withSequence(
        withTiming(11, { duration: 400, easing: Easing.linear }),
        withTiming(4, { duration: 400, easing: Easing.linear }),
        withTiming(7, { duration: 400, easing: Easing.linear }),
        withTiming(11, { duration: 400, easing: Easing.linear })
      ),
      -1,
      false
    );
    return () => {
      cancelAnimation(rotation);
      cancelAnimation(scale);
      cancelAnimation(radius);
    };
  }, [radius, reducedMotion, rotation, scale]);

  const outerStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${rotation.value}deg` },
      { scale: scale.value },
    ],
  }));
  const squareStyle = useAnimatedStyle(() => ({
    borderRadius: radius.value,
  }));

  const squareSize = (size * 22) / 36;

  return (
    <View
      style={[styles.box, { width: size, height: size }]}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[styles.center, outerStyle]}>
        <Animated.View
          style={[
            styles.square,
            { width: squareSize, height: squareSize },
            squareStyle,
          ]}
        />
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  square: {
    backgroundColor: THINKING_BLUE,
  },
});
