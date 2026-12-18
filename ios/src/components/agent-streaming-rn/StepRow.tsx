import React, { useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  UIManager,
  View,
  ViewStyle,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { TextShimmer } from './TextShimmer';
import { getAgentTheme, ThemeMode } from './theme';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export interface StepRowProps {
  status: 'active' | 'done' | 'error';
  label: string;
  doneLabel?: string;
  detail?: string;
  output?: string;
  durationLabel?: string;
  theme?: ThemeMode;
  style?: StyleProp<ViewStyle>;
}

/** Ultra-minimal, icon-free typographic row for commands, file reads, and searches */
export const StepRow: React.FC<StepRowProps> = React.memo(
  ({
    status,
    label,
    doneLabel,
    detail,
    output,
    durationLabel,
    theme = 'light',
    style,
  }) => {
    const t = getAgentTheme(theme);
    const reducedMotion = useReducedMotion();
    const [expanded, setExpanded] = useState(false);

    const isActive = status === 'active';
    const isError = status === 'error';
    const trimmedDetail = detail?.trim() ?? '';
    const trimmedOutput = output?.trim() ?? '';
    const hasBody = Boolean(trimmedDetail || trimmedOutput);
    const displayLabel = isActive ? label : (doneLabel ?? label);
    const clippedOutput =
      trimmedOutput.length > 1500
        ? `${trimmedOutput.slice(0, 1500)}\n…`
        : trimmedOutput;

    const toggle = () => {
      if (!hasBody) return;
      if (Platform.OS !== 'web' && !reducedMotion) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      }
      setExpanded((v) => !v);
    };

    const rowContent = (
      <View style={styles.row}>
        <View style={styles.labelWrap}>
          {isActive ? (
            <TextShimmer
              text={displayLabel}
              active
              baseColor={t.shimmerBase}
              highlightColor={t.shimmerHighlight}
            />
          ) : (
            <Text
              numberOfLines={1}
              style={[styles.doneLabel, { color: isError ? t.danger : t.muted }]}
            >
              {displayLabel}
            </Text>
          )}
        </View>
        {expanded ? (
          <Text style={[styles.rightMeta, { color: t.muted }]}>Hide</Text>
        ) : durationLabel ? (
          <Text style={[styles.rightMeta, { color: t.subtle }]}>{durationLabel}</Text>
        ) : null}
      </View>
    );

    return (
      <View style={[styles.container, style]}>
        {hasBody ? (
          <Pressable
            onPress={toggle}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={displayLabel}
            style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
          >
            {rowContent}
          </Pressable>
        ) : (
          <View style={styles.staticWrap}>{rowContent}</View>
        )}

        {expanded && hasBody ? (
          <View style={[styles.bodyBox, { backgroundColor: t.surface, borderColor: t.border }]}>
            {trimmedDetail ? (
              <Text style={[styles.detailText, { color: t.muted }]} selectable>
                {trimmedDetail}
              </Text>
            ) : null}
            {clippedOutput ? (
              <Text style={[styles.outputText, { color: isError ? t.danger : t.text }]} selectable>
                {clippedOutput}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }
);

StepRow.displayName = 'StepRow';

const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

const styles = StyleSheet.create({
  container: { width: '100%' },
  pressable: {
    minHeight: 38,
    justifyContent: 'center',
  },
  staticWrap: {
    minHeight: 24,
    justifyContent: 'center',
  },
  pressed: { opacity: 0.65 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  labelWrap: {
    flex: 1,
    minWidth: 0,
  },
  doneLabel: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '400',
    letterSpacing: -0.15,
    flexShrink: 1,
  },
  rightMeta: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  bodyBox: {
    marginTop: 6,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 6,
  },
  detailText: {
    fontFamily: mono,
    fontSize: 12,
    lineHeight: 17.5,
  },
  outputText: {
    fontFamily: mono,
    fontSize: 12,
    lineHeight: 17.5,
  },
});
