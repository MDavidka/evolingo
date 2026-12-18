import React, { useState } from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { getAgentTheme, ThemeMode } from './theme';

export interface ProblemNoticeProps {
  message: string;
  details?: string;
  onRetry?: () => void;
  theme?: ThemeMode;
  style?: StyleProp<ViewStyle>;
}

/** Minimal icon-free Problem / Error block with hairline accent, Details, and optional Retry */
export const ProblemNotice: React.FC<ProblemNoticeProps> = React.memo(
  ({ message, details, onRetry, theme = 'light', style }) => {
    const t = getAgentTheme(theme);
    const [showDetails, setShowDetails] = useState(false);

    return (
      <View
        style={[
          styles.box,
          { borderLeftColor: t.danger, backgroundColor: t.dangerBg },
          style,
        ]}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: t.danger }]}>Problem</Text>
          <View style={styles.actions}>
            {details ? (
              <Pressable
                onPress={() => setShowDetails((v) => !v)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityState={{ expanded: showDetails }}
                accessibilityLabel={showDetails ? 'Hide problem details' : 'Show problem details'}
                style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
              >
                <Text style={[styles.action, { color: t.muted }]}>
                  {showDetails ? 'Hide' : 'Details'}
                </Text>
              </Pressable>
            ) : null}
            {onRetry ? (
              <Pressable
                onPress={onRetry}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Retry"
                style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
              >
                <Text style={[styles.action, { color: t.text }]}>Retry</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <Text style={[styles.message, { color: t.muted }]} selectable>
          {message}
        </Text>

        {showDetails && details ? (
          <View style={[styles.stackBox, { backgroundColor: t.surface }]}>
            <Text style={[styles.stackText, { color: t.muted }]} selectable>
              {details}
            </Text>
          </View>
        ) : null}
      </View>
    );
  }
);

ProblemNotice.displayName = 'ProblemNotice';

const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

const styles = StyleSheet.create({
  box: {
    borderLeftWidth: 2,
    paddingLeft: 14,
    paddingRight: 14,
    paddingVertical: 10,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 14, fontWeight: '500', letterSpacing: -0.1 },
  actions: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  actionBtn: { minHeight: 34, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  action: { fontSize: 12, fontWeight: '500' },
  message: { marginTop: 2, fontSize: 14, lineHeight: 21 },
  stackBox: { marginTop: 10, padding: 10, borderRadius: 8 },
  stackText: { fontFamily: mono, fontSize: 11.5, lineHeight: 17 },
});
