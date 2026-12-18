import React, { useEffect, useRef, useState } from 'react';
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

export interface ThinkingBlockProps {
  status: 'active' | 'done';
  content: string;
  durationLabel?: string;
  autoCollapseOnDone?: boolean;
  theme?: ThemeMode;
  style?: StyleProp<ViewStyle>;
}

/** Icon-free Thinking block with live streaming prose and collapsible Done state */
export const ThinkingBlock: React.FC<ThinkingBlockProps> = React.memo(
  ({
    status,
    content,
    durationLabel,
    autoCollapseOnDone = true,
    theme = 'light',
    style,
  }) => {
    const t = getAgentTheme(theme);
    const reducedMotion = useReducedMotion();
    const isActive = status === 'active';
    const [expanded, setExpanded] = useState(() => isActive);
    const wasActiveRef = useRef(isActive);

    useEffect(() => {
      if (wasActiveRef.current && !isActive && autoCollapseOnDone) {
        if (Platform.OS !== 'web' && !reducedMotion) {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        }
        setExpanded(false);
      } else if (!wasActiveRef.current && isActive) {
        setExpanded(true);
      }
      wasActiveRef.current = isActive;
    }, [isActive, autoCollapseOnDone, reducedMotion]);

    const trimmed = content.trim();
    const hasContent = trimmed.length > 0;
    const doneLabel = durationLabel ? `Thought for ${durationLabel}` : 'Thought';

    const toggle = () => {
      if (isActive || !hasContent) return;
      if (Platform.OS !== 'web' && !reducedMotion) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      }
      setExpanded((prev) => !prev);
    };

    const paragraphs = hasContent ? trimmed.split(/\n\n+/) : [];

    return (
      <View style={[styles.container, style]}>
        {isActive ? (
          <View style={styles.headerRow}>
            <TextShimmer
              text="Thinking..."
              active
              baseColor={t.shimmerBase}
              highlightColor={t.shimmerHighlight}
            />
          </View>
        ) : hasContent ? (
          <Pressable
            onPress={toggle}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={doneLabel}
            style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
          >
            <Text style={[styles.doneTrigger, { color: t.muted }]}>{doneLabel}</Text>
          </Pressable>
        ) : (
          <View style={styles.headerRow}>
            <Text style={[styles.doneTrigger, { color: t.muted }]}>{doneLabel}</Text>
          </View>
        )}

        {expanded && paragraphs.length > 0 ? (
          <View style={[styles.body, { borderLeftColor: t.border }]}>
            {paragraphs.map((para, i) => (
              <Text
                key={i}
                style={[
                  styles.paragraph,
                  { color: t.muted },
                  i < paragraphs.length - 1 && styles.gap,
                ]}
              >
                {para}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
    );
  }
);

ThinkingBlock.displayName = 'ThinkingBlock';

const styles = StyleSheet.create({
  container: { width: '100%' },
  headerRow: { minHeight: 24, justifyContent: 'center' },
  trigger: {
    minHeight: 38,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  pressed: { opacity: 0.6 },
  doneTrigger: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '500',
    letterSpacing: -0.15,
    fontVariant: ['tabular-nums'],
  },
  body: {
    marginTop: 6,
    paddingLeft: 10,
    borderLeftWidth: 1.5,
  },
  paragraph: {
    fontSize: 14.5,
    lineHeight: 22,
    fontWeight: '400',
    letterSpacing: -0.1,
  },
  gap: { marginBottom: 10 },
});
