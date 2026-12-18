import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { SkillBookIcon } from './SkillBookIcon';
import { TextShimmer } from './TextShimmer';
import { getAgentTheme, ThemeMode } from './theme';

export interface SkillRowProps {
  name: string;
  status: 'active' | 'done';
  theme?: ThemeMode;
  style?: StyleProp<ViewStyle>;
}

/** Chunky rounded Book icon + Skill name */
export const SkillRow: React.FC<SkillRowProps> = React.memo(
  ({ name, status, theme = 'light', style }) => {
    const t = getAgentTheme(theme);
    const isActive = status === 'active';

    return (
      <View style={[styles.row, style]}>
        <SkillBookIcon
          size={18}
          solid={!isActive}
          color={isActive ? t.bookOutline : t.text}
        />
        {isActive ? (
          <View style={styles.labelWrap}>
            <TextShimmer
              text={`Using skill · ${name}`}
              active
              baseColor={t.shimmerBase}
              highlightColor={t.shimmerHighlight}
              style={styles.text}
            />
          </View>
        ) : (
          <View style={styles.doneLabel}>
            <Text style={[styles.title, { color: t.text }]}>Skill</Text>
            <Text style={[styles.sep, { color: t.subtle }]}>·</Text>
            <Text style={[styles.text, { color: t.muted }]} numberOfLines={1}>
              {name}
            </Text>
          </View>
        )}
      </View>
    );
  }
);

SkillRow.displayName = 'SkillRow';

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, flexWrap: 'wrap' },
  labelWrap: { flexShrink: 1, minWidth: 0 },
  doneLabel: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1, minWidth: 0 },
  title: { fontSize: 14.5, lineHeight: 21, fontWeight: '500', letterSpacing: -0.15 },
  sep: { fontSize: 14.5 },
  text: { fontSize: 14.5, lineHeight: 21, flexShrink: 1 },
});
