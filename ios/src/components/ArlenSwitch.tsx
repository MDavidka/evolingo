import React from 'react';
import { Platform, Switch, type SwitchProps } from 'react-native';

/**
 * Monochrome Arlen switch that disables React Native Web's default teal active thumb.
 */
export const ArlenSwitch: React.FC<SwitchProps> = ({
  trackColor,
  thumbColor,
  ios_backgroundColor,
  ...rest
}) => {
  const webProps =
    Platform.OS === 'web'
      ? ({ activeThumbColor: '#FFFFFF' } as Record<string, unknown>)
      : {};

  return (
    <Switch
      trackColor={trackColor ?? { false: '#E0E0E0', true: '#101010' }}
      thumbColor={thumbColor ?? '#FFFFFF'}
      ios_backgroundColor={ios_backgroundColor ?? '#E0E0E0'}
      {...webProps}
      {...rest}
    />
  );
};
