import React from 'react';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';

export interface LiquidGlassViewProps extends ViewProps {
  glassStyle?: 'regular' | 'clear';
  cornerRadius?: number;
}

/**
 * Cross-platform Liquid Glass container.
 * On iOS 26+ this pairs with `LiquidGlassView.swift` (UIGlassEffect);
 * on Android and older iOS it falls back to a translucent surface.
 */
export function LiquidGlassView({
  glassStyle = 'regular',
  cornerRadius = 24,
  style,
  children,
  ...rest
}: LiquidGlassViewProps) {
  return (
    <View
      style={[
        styles.base,
        {
          borderRadius: cornerRadius,
          backgroundColor:
            glassStyle === 'clear'
              ? 'rgba(255,255,255,0.45)'
              : Platform.OS === 'ios'
                ? 'rgba(255,255,255,0.72)'
                : 'rgba(255,255,255,0.92)',
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(224,224,224,0.85)',
  },
});
