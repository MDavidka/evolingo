import React from 'react';
import { LiquidGlassView, type LiquidGlassViewProps } from './LiquidGlassView';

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
      {...props}
      style={[{ borderWidth: 0 }, props.style]}
    />
  );
}

export function GlassView(
  props: LiquidGlassViewProps & {
    isInteractive?: boolean;
    glassEffectStyle?: string;
    colorScheme?: string;
    tintColor?: string;
  }
) {
  return <LiquidGlassView {...props} />;
}

export function GlassContainer(props: LiquidGlassViewProps & { spacing?: number }) {
  return <LiquidGlassView {...props} />;
}

export function isLiquidGlassAvailable(): boolean {
  return true;
}

export function isGlassEffectAPIAvailable(): boolean {
  return true;
}
