import React, { useEffect, useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface VoiceListeningOverlayProps {
  visible: boolean;
  /** Live transcript of what the user is saying. */
  transcript: string;
  isListening: boolean;
  /** True while the assistant is working on / speaking a reply. */
  isBusy?: boolean;
  hint?: string | null;
  onToggleListening: () => void;
  onSend: () => void;
  onClose: () => void;
}

// Relative resting heights of the five waveform bars (matches the reference).
const BAR_BASE = [0.38, 0.72, 1, 0.72, 0.38];
const BAR_MAX = 44;
const BAR_DURATIONS = [420, 520, 360, 560, 460];

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function Star({ x, y, size, opacity }: { x: number; y: number; size: number; opacity: number }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: `${x * 100}%`,
        top: `${y * 100}%`,
        width: size,
        height: size,
        borderRadius: size,
        backgroundColor: '#FFFFFF',
        opacity,
      }}
    />
  );
}

function WaveBar({ index, active, reduced }: { index: number; active: boolean; reduced: boolean }) {
  const scale = useSharedValue(BAR_BASE[index]);

  useEffect(() => {
    cancelAnimation(scale);
    if (!active || reduced) {
      scale.value = withTiming(BAR_BASE[index], { duration: 200 });
      return;
    }
    const low = Math.max(0.18, BAR_BASE[index] * 0.35);
    scale.value = withDelay(
      index * 60,
      withRepeat(
        withSequence(
          withTiming(1, { duration: BAR_DURATIONS[index], easing: Easing.inOut(Easing.quad) }),
          withTiming(low, { duration: BAR_DURATIONS[index], easing: Easing.inOut(Easing.quad) })
        ),
        -1,
        true
      )
    );
    return () => cancelAnimation(scale);
  }, [active, index, reduced, scale]);

  const style = useAnimatedStyle(() => ({ height: BAR_MAX * scale.value }));
  return <Animated.View style={[styles.bar, style]} />;
}

export function VoiceListeningOverlay({
  visible,
  transcript,
  isListening,
  isBusy,
  hint,
  onToggleListening,
  onSend,
  onClose,
}: VoiceListeningOverlayProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();

  const stars = useMemo(() => {
    const rand = seeded(42);
    return Array.from({ length: 90 }, () => {
      const r = rand();
      return {
        x: rand(),
        // Denser toward the bottom of the screen, like the reference.
        y: 1 - r * r,
        size: rand() > 0.85 ? 2.2 : 1.3,
        opacity: 0.18 + rand() * 0.6,
      };
    });
  }, []);

  const text = transcript.trim();
  const placeholder = isBusy ? 'Thinking…' : isListening ? 'Listening…' : 'Tap the waveform to talk';

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        {stars.map((s, i) => (
          <Star key={i} {...s} />
        ))}

        <Pressable
          style={[styles.closeBtn, { top: insets.top + 12 }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close voice mode"
          hitSlop={12}
        >
          <Text style={styles.closeGlyph}>✕</Text>
        </Pressable>

        <View style={[styles.textWrap, { bottom: insets.bottom + 190 }]}>
          <Text style={[styles.transcript, !text && styles.placeholder]} numberOfLines={6}>
            {text || placeholder}
          </Text>
          {!!hint && <Text style={styles.hint}>{hint}</Text>}
        </View>

        <View style={[styles.footer, { paddingBottom: insets.bottom + 40 }]}>
          {!!text && !isBusy && (
            <Pressable
              style={styles.sendBtn}
              onPress={onSend}
              accessibilityRole="button"
              accessibilityLabel="Send"
            >
              <Text style={styles.sendGlyph}>↑</Text>
            </Pressable>
          )}
          <Pressable
            onPress={onToggleListening}
            accessibilityRole="button"
            accessibilityLabel={isListening ? 'Stop listening' : 'Start listening'}
            accessibilityState={{ selected: isListening }}
            hitSlop={24}
            style={styles.waveBtn}
          >
            <View style={styles.wave}>
              {BAR_BASE.map((_, i) => (
                <WaveBar key={i} index={i} active={isListening || !!isBusy} reduced={reduced} />
              ))}
            </View>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  closeBtn: {
    position: 'absolute',
    right: 20,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  closeGlyph: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  textWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 36,
    alignItems: 'center',
  },
  transcript: {
    color: '#FFFFFF',
    fontSize: 27,
    lineHeight: 35,
    fontWeight: '700',
    textAlign: 'center',
  },
  placeholder: { color: 'rgba(255,255,255,0.45)' },
  hint: {
    marginTop: 14,
    color: 'rgba(255,255,255,0.55)',
    fontSize: 14,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    gap: 28,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendGlyph: { color: '#000000', fontSize: 24, fontWeight: '700', marginTop: -2 },
  waveBtn: { height: BAR_MAX + 16, justifyContent: 'center' },
  wave: { flexDirection: 'row', alignItems: 'center', gap: 5, height: BAR_MAX },
  bar: { width: 3, borderRadius: 2, backgroundColor: '#FFFFFF' },
});
