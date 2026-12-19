import React from 'react';
import {
  Platform,
  StyleSheet,
  View,
  requireNativeComponent,
  type ViewProps,
} from 'react-native';

export interface LiquidGlassViewProps extends ViewProps {
  glassStyle?: 'regular' | 'clear';
  cornerRadius?: number;
}

const NativeLiquidGlassView =
  Platform.OS === 'ios'
    ? requireNativeComponent<LiquidGlassViewProps>('LiquidGlassView')
    : null;

/**
 * Cross-platform Liquid Glass container.
 * On iOS this renders the native UIKit `LiquidGlassView` (`UIGlassEffect` on iOS 26+,
 * `UIBlurEffect` on earlier iOS); on Android it falls back to a translucent surface.
 */
export function LiquidGlassView({
  glassStyle = 'regular',
  cornerRadius = 24,
  style,
  children,
  ...rest
}: LiquidGlassViewProps) {
  if (NativeLiquidGlassView) {
    return (
      <NativeLiquidGlassView
        glassStyle={glassStyle}
        cornerRadius={cornerRadius}
        style={[styles.nativeBase, { borderRadius: cornerRadius }, style]}
        {...rest}
      >
        {children}
      </NativeLiquidGlassView>
    );
  }

  return (
    <View
      style={[
        styles.androidBase,
        {
          borderRadius: cornerRadius,
          backgroundColor:
            glassStyle === 'clear'
              ? 'rgba(255,255,255,0.45)'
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
  nativeBase: {
    overflow: 'hidden',
  },
  androidBase: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(224,224,224,0.85)',
  },
});
