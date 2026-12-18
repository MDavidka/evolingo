import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { TextShimmer } from './TextShimmer';
import { getAgentTheme, ThemeMode } from './theme';

export interface SubagentRowProps {
  name: string;
  detail: string;
  color?: string;
  status: 'active' | 'done';
  theme?: ThemeMode;
  style?: StyleProp<ViewStyle>;
}

/** Color Dot + Subagent name + status text */
export const SubagentRow: React.FC<SubagentRowProps> = React.memo(
  ({ name, detail, color = '#6366F1', status, theme = 'light', style }) => {
    const t = getAgentTheme(theme);
    const reducedMotion = useReducedMotion();
    const isActive = status === 'active';
    const pulse = useRef(new Animated.Value(0)).current;
    const useNative = Platform.OS !== 'web';

    useEffect(() => {
      if (!isActive || reducedMotion) {
        pulse.stopAnimation();
        pulse.setValue(1);
        return;
      }
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: useNative }),
          Animated.timing(pulse, { toValue: 0, duration: 800, useNativeDriver: useNative }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }, [isActive, pulse, reducedMotion, useNative]);

    const dotStyle =
      isActive && !reducedMotion
        ? {
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
            transform: [
              { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1.18] }) },
            ],
          }
        : undefined;

    return (
      <View style={[styles.row, style]}>
        <Animated.View style={[styles.dot, { backgroundColor: color }, dotStyle]} />
        <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[styles.sep, { color: t.subtle }]}>·</Text>
        <View style={styles.detailWrap}>
          {isActive ? (
            <TextShimmer
              text={detail}
              active
              baseColor={t.shimmerBase}
              highlightColor={t.shimmerHighlight}
              style={styles.detail}
            />
          ) : (
            <Text style={[styles.detail, { color: t.muted }]} numberOfLines={2}>
              {detail}
            </Text>
          )}
        </View>
      </View>
    );
  }
);

SubagentRow.displayName = 'SubagentRow';

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '500',
    letterSpacing: -0.15,
    flexShrink: 1,
  },
  sep: { fontSize: 14.5 },
  detailWrap: { flexShrink: 1, minWidth: 0 },
  detail: { fontSize: 14.5, lineHeight: 21, fontWeight: '400' },
});
