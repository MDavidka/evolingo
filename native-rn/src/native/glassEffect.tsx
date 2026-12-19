import React from 'react';
import { StyleSheet } from 'react-native';
import { LiquidGlassView, type LiquidGlassViewProps } from './LiquidGlassView';

function resolveCornerRadius(style: LiquidGlassViewProps['style'], fallback = 24): number {
  const flat = StyleSheet.flatten(style);
  if (flat && typeof flat.borderRadius === 'number') {
    return flat.borderRadius;
  }
  return fallback;
}

function resolveGlassStyle(
  input: string | { style?: string } | undefined
): 'regular' | 'clear' {
  if (typeof input === 'string') return input === 'clear' ? 'clear' : 'regular';
  if (input && typeof input === 'object' && input.style === 'clear') return 'clear';
  return 'regular';
}

export function BlurView(
  props: LiquidGlassViewProps & {
    intensity?: number;
    tint?: string;
    blurMethod?: string;
  }
) {
  return (
    <LiquidGlassView
      cornerRadius={0}
      glassStyle="regular"
      {...props}
      style={[{ backgroundColor: 'transparent', borderWidth: 0 }, props.style]}
    />
  );
}

export function GlassView(
  props: LiquidGlassViewProps & {
    isInteractive?: boolean;
    glassEffectStyle?: string | { style?: string; animate?: boolean; animationDuration?: number };
    colorScheme?: string;
    tintColor?: string;
  }
) {
  const { glassEffectStyle, style, ...rest } = props;
  const cornerRadius = resolveCornerRadius(style, 24);
  const glassStyle = resolveGlassStyle(glassEffectStyle);

  return (
    <LiquidGlassView
      glassStyle={glassStyle}
      cornerRadius={cornerRadius}
      style={[{ backgroundColor: 'transparent' }, style]}
      {...rest}
    />
  );
}

export function GlassContainer(props: LiquidGlassViewProps & { spacing?: number }) {
  const { style, ...rest } = props;
  return (
    <LiquidGlassView
      cornerRadius={resolveCornerRadius(style, 24)}
      style={[{ backgroundColor: 'transparent' }, style]}
      {...rest}
    />
  );
}

export function isLiquidGlassAvailable(): boolean {
  return true;
}

export function isGlassEffectAPIAvailable(): boolean {
  return true;
}
