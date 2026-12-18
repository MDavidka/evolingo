import React, { useEffect, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { EvoTheme } from '../theme/tokens';

export interface PopupParagraphSegment {
  t: string;
  link?: boolean;
}

export interface ConnectPopupProps {
  visible: boolean;
  icon: ReactNode;
  title: string;
  subtitle: string;
  byline?: string;
  onLearnMore?: () => void;
  paragraphs: PopupParagraphSegment[][];
  primaryLabel: string;
  onConnect: () => void;
  onDismiss: () => void;
}

/**
 * ChatGPT-style connect sheet, copied from the reference: floating white
 * card on a dimmed backdrop, centered app icon and title, byline with a
 * Learn more link, grey data paragraphs, and two full-width black pill
 * buttons (Connect / Cancel). Used for every connect/import flow.
 */
export const ConnectPopup: React.FC<ConnectPopupProps> = ({
  visible,
  icon,
  title,
  subtitle,
  byline,
  onLearnMore,
  paragraphs,
  primaryLabel,
  onConnect,
  onDismiss,
}) => {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      progress.value = withSpring(1, { damping: 26, stiffness: 300, mass: 0.9 });
    } else {
      progress.value = 0;
    }
  }, [progress, visible]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 56 }],
  }));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onDismiss}>
      <View style={styles.backdrop}>
        <Animated.View style={[styles.dim, backdropStyle]} pointerEvents="none" />
        <Pressable
          onPress={onDismiss}
          style={styles.backdropHit}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
        />
        <Animated.View style={[styles.card, cardStyle]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.cardContent}>
            <View style={styles.iconTile}>{icon}</View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
            {byline ? (
              <Text style={styles.byline}>
                {byline}
                {onLearnMore ? (
                  <>
                    {' · '}
                    <Text style={styles.link} onPress={onLearnMore}>
                      Learn more
                    </Text>
                  </>
                ) : null}
              </Text>
            ) : null}

            {paragraphs.map((segments, idx) => (
              <Text key={idx} style={styles.paragraph}>
                {segments.map((seg, segIdx) =>
                  seg.link ? (
                    <Text
                      key={segIdx}
                      style={styles.link}
                      onPress={onLearnMore ?? onDismiss}
                    >
                      {seg.t}
                    </Text>
                  ) : (
                    seg.t
                  )
                )}
              </Text>
            ))}

            <Pressable
              onPress={onConnect}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={primaryLabel}
            >
              <Text style={styles.btnText}>{primaryLabel}</Text>
            </Pressable>
            <Pressable
              onPress={onDismiss}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Cancel connect"
            >
              <Text style={styles.btnText}>Cancel</Text>
            </Pressable>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  dim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(28, 28, 31, 0.4)',
  },
  backdropHit: {
    ...StyleSheet.absoluteFill,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 36,
    borderCurve: 'continuous',
    maxHeight: '86%',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 36,
    elevation: 16,
  },
  cardContent: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 20,
    alignItems: 'stretch',
  },
  iconTile: {
    width: 64,
    height: 64,
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: EvoTheme.colors.line,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  title: {
    fontSize: 27,
    fontWeight: '700',
    color: EvoTheme.colors.ink,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 22,
    color: EvoTheme.colors.secondary,
    textAlign: 'center',
    marginTop: 8,
  },
  byline: {
    fontSize: 15,
    color: EvoTheme.colors.secondary,
    textAlign: 'center',
    marginTop: 6,
  },
  paragraph: {
    fontSize: 13.5,
    lineHeight: 19,
    color: '#8E8E93',
    marginTop: 16,
  },
  link: {
    color: '#8E8E93',
    textDecorationLine: 'underline',
  },
  primaryBtn: {
    marginTop: 24,
    height: 56,
    borderRadius: 28,
    backgroundColor: EvoTheme.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtn: {
    marginTop: 12,
    height: 56,
    borderRadius: 28,
    backgroundColor: EvoTheme.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 16.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  pressed: { opacity: 0.82 },
});
