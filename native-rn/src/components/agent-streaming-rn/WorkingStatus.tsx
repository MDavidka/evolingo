import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { TextShimmer } from './TextShimmer';
import { getAgentTheme, ThemeMode } from './theme';

export interface WorkingStatusProps {
  status: 'active' | 'done' | 'compacting';
  label?: string;
  durationLabel?: string;
  theme?: ThemeMode;
  style?: StyleProp<ViewStyle>;
}

/** Purely typographic Working / Done / Compacting status (zero icons) */
export const WorkingStatus: React.FC<WorkingStatusProps> = React.memo(
  ({ status, label, durationLabel, theme = 'light', style }) => {
    const t = getAgentTheme(theme);

    if (status === 'done') {
      const doneText = label ?? (durationLabel ? `Worked for ${durationLabel}` : 'Worked');
      return (
        <View style={[styles.row, style]}>
          <Text style={[styles.doneText, { color: t.muted }]}>{doneText}</Text>
        </View>
      );
    }

    const activeText =
      label ?? (status === 'compacting' ? 'Compacting context...' : 'Working...');

    return (
      <View style={[styles.row, style]}>
        <TextShimmer
          text={activeText}
          active
          baseColor={t.shimmerBase}
          highlightColor={t.shimmerHighlight}
        />
      </View>
    );
  }
);

WorkingStatus.displayName = 'WorkingStatus';

const styles = StyleSheet.create({
  row: { alignSelf: 'flex-start' },
  doneText: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '500',
    letterSpacing: -0.15,
    fontVariant: ['tabular-nums'],
  },
});
