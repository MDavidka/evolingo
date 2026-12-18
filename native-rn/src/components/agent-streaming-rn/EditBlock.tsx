import React, { useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  UIManager,
  View,
  ViewStyle,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { TextShimmer } from './TextShimmer';
import { DiffLine } from './types';
import { getAgentTheme, ThemeMode } from './theme';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export interface EditBlockProps {
  fileName: string;
  status: 'active' | 'done';
  additions: number;
  deletions: number;
  diff: DiffLine[];
  defaultExpanded?: boolean;
  theme?: ThemeMode;
  style?: StyleProp<ViewStyle>;
}

/** Minimal icon-free file edit block with expandable unified diff */
export const EditBlock: React.FC<EditBlockProps> = React.memo(
  ({
    fileName,
    status,
    additions,
    deletions,
    diff,
    defaultExpanded = false,
    theme = 'light',
    style,
  }) => {
    const t = getAgentTheme(theme);
    const reducedMotion = useReducedMotion();
    const [expanded, setExpanded] = useState(defaultExpanded);
    const isActive = status === 'active';
    const hasDiff = diff.length > 0;

    const toggle = () => {
      if (!hasDiff) return;
      if (Platform.OS !== 'web' && !reducedMotion) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      }
      setExpanded((v) => !v);
    };

    const headerInner = (
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          {isActive ? (
            <TextShimmer
              text={`Editing ${fileName}...`}
              active
              baseColor={t.shimmerBase}
              highlightColor={t.shimmerHighlight}
            />
          ) : (
            <Text style={[styles.title, { color: t.text }]} numberOfLines={1}>
              Edited {fileName}
            </Text>
          )}
          {!isActive && (additions > 0 || deletions > 0) ? (
            <View style={styles.counters}>
              <Text style={[styles.counter, { color: t.diffAddText }]}>+{additions}</Text>
              <Text style={[styles.counter, { color: t.danger }]}>-{deletions}</Text>
            </View>
          ) : null}
        </View>
        {hasDiff ? (
          <Text style={[styles.toggle, { color: t.muted }]}>
            {expanded ? 'Hide diff' : 'Diff'}
          </Text>
        ) : null}
      </View>
    );

    return (
      <View style={[styles.container, style]}>
        {hasDiff ? (
          <Pressable
            onPress={toggle}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={`${isActive ? 'Editing' : 'Edited'} ${fileName}, ${expanded ? 'hide diff' : 'show diff'}`}
            style={({ pressed }) => [styles.headerPressable, pressed && styles.pressed]}
          >
            {headerInner}
          </Pressable>
        ) : (
          <View style={styles.headerStatic}>{headerInner}</View>
        )}

        {expanded && hasDiff ? (
          <View style={[styles.diffBox, { backgroundColor: t.surface, borderColor: t.border }]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.diffInner}>
                {diff.map((line, i) => {
                  const bg =
                    line.type === 'add'
                      ? t.diffAddBg
                      : line.type === 'del'
                        ? t.diffDelBg
                        : 'transparent';
                  const fg =
                    line.type === 'add'
                      ? t.diffAddText
                      : line.type === 'del'
                        ? t.diffDelText
                        : t.muted;
                  const prefix = line.type === 'add' ? '+' : line.type === 'del' ? '-' : ' ';
                  return (
                    <View key={i} style={[styles.diffRow, { backgroundColor: bg }]}>
                      <Text style={[styles.lineNum, { color: t.subtle }]}>
                        {line.lineNumber ?? ''}
                      </Text>
                      <Text style={[styles.diffCode, { color: fg }]} selectable>
                        {prefix} {line.content}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        ) : null}
      </View>
    );
  }
);

EditBlock.displayName = 'EditBlock';

const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

const styles = StyleSheet.create({
  container: { width: '100%' },
  headerPressable: {
    minHeight: 38,
    justifyContent: 'center',
  },
  headerStatic: {
    minHeight: 24,
    justifyContent: 'center',
  },
  pressed: { opacity: 0.65 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
    flexWrap: 'wrap',
    minWidth: 0,
  },
  title: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '500',
    letterSpacing: -0.15,
    flexShrink: 1,
  },
  counters: { flexDirection: 'row', gap: 6 },
  counter: {
    fontFamily: mono,
    fontSize: 12.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  toggle: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 0,
  },
  diffBox: {
    marginTop: 8,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
  },
  diffInner: { paddingVertical: 6, minWidth: '100%' },
  diffRow: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 1.5, gap: 10 },
  lineNum: {
    fontFamily: mono,
    fontSize: 11.5,
    width: 26,
    textAlign: 'right',
    opacity: 0.72,
    fontVariant: ['tabular-nums'],
  },
  diffCode: { fontFamily: mono, fontSize: 12, lineHeight: 19 },
});
