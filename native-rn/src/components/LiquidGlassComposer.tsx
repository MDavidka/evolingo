import React, { useEffect, useRef, useState } from 'react';
import {
  ActionSheetIOS,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeIn,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { EvoTheme } from '../theme/tokens';
import {
  ARLEN_ICON_STROKE,
  ArlenCheckIcon,
  ArlenChevronDownIcon,
  ArlenCloseIcon,
  ArlenFilesIcon,
  ArlenMicIcon,
  ArlenPlusIcon,
  ArlenArrowRightIcon,
  ArlenSendIcon,
  ArlenStopIcon,
} from './ArlenIcons';
import { GlassSurface } from './glass';

export interface ComposerAttachment {
  id: string;
  name: string;
  kind: 'file' | 'image' | 'note';
  /** Local content URI, used to show a picture preview instead of the file name. */
  uri?: string;
}

export type ChatMode = 'Tutor' | 'Fast' | 'Plan' | 'Auto';

interface LiquidGlassComposerProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  placeholder?: string;
  isStreaming?: boolean;
  onStopStreaming?: () => void;
  onPressPlus?: () => void;
  onPressMic?: () => void;
  onPressVoiceMode?: () => void;
  /** Cancel dictation and discard its text (swipe-left target). */
  onCancelRecording?: () => void;
  /** Stop dictation and send the dictated text. */
  onSendRecording?: () => void;
  /** Small status line inside the recording bar (unsupported/error hints). */
  recordingHint?: string | null;
  attachment?: ComposerAttachment | null;
  onRemoveAttachment?: () => void;
  isRecording?: boolean;
  activeMode?: ChatMode;
  onChangeMode?: (mode: ChatMode) => void;
  /** Orb gets the tall rectangular composer with its own bottom action row. */
  variant?: 'default' | 'orb';
  /** Model pill label for the Orb variant (e.g. the active coder's configured model). */
  modelLabel?: string;
  onPressModel?: () => void;
}

const TOUCH_RETENTION = { top: 20, bottom: 20, left: 20, right: 20 };
const WAVE_PATTERN = [7, 12, 5, 16, 9, 13, 6, 17, 10, 4, 14, 8, 12, 6];

export const LiquidGlassComposer: React.FC<LiquidGlassComposerProps> = ({
  value,
  onChangeText,
  onSend,
  placeholder = 'Ask anything',
  isStreaming = false,
  onStopStreaming,
  onPressPlus,
  onPressMic,
  onPressVoiceMode,
  onCancelRecording,
  onSendRecording,
  recordingHint = null,
  attachment,
  onRemoveAttachment,
  isRecording = false,
  activeMode = 'Tutor',
  onChangeMode,
  variant = 'default',
  modelLabel,
  onPressModel,
}) => {
  const reducedMotion = useReducedMotion();
  const isOrb = variant === 'orb';
  const [isFocused, setIsFocused] = useState(false);
  const [inputHeight, setInputHeight] = useState(44);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasContent = value.trim().length > 0 || Boolean(attachment);
  const isMultiline =
    value.length > 0 && (value.includes('\n') || inputHeight > (isOrb ? 84 : 54));
  const isOpenState = isFocused || hasContent || isMultiline;
  // The Orb composer starts as a pill capsule while idle and morphs smoothly
  // into a rounded rectangle with its bottom action row once active — without
  // ever unmounting or remounting the TextInput.
  const orbExpanded = isOrb && isOpenState;
  const isRectShape = orbExpanded || isMultiline;
  const showModePill = !isOrb && isFocused && !hasContent && !isMultiline;
  const minInputHeight = orbExpanded ? 56 : 44;

  const expandSV = useSharedValue(orbExpanded ? 1 : 0);
  const radiusSV = useSharedValue(isRectShape ? 1 : 0);
  const modeInsetSV = useSharedValue(showModePill ? 1 : 0);

  useEffect(() => {
    const dur = reducedMotion ? 0 : 210;
    const ease = Easing.out(Easing.cubic);
    expandSV.value = withTiming(orbExpanded ? 1 : 0, { duration: dur, easing: ease });
    radiusSV.value = withTiming(isRectShape ? 1 : 0, { duration: dur, easing: ease });
    modeInsetSV.value = withTiming(showModePill ? 1 : 0, { duration: dur, easing: ease });
  }, [expandSV, isRectShape, modeInsetSV, orbExpanded, radiusSV, reducedMotion, showModePill]);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  const [waveTick, setWaveTick] = useState(0);
  const recordingOffsetX = useSharedValue(0);

  useEffect(() => {
    if (!isRecording || reducedMotion) return;
    const timer = setInterval(() => setWaveTick((tick) => tick + 1), 150);
    return () => clearInterval(timer);
  }, [isRecording, reducedMotion]);

  const handleCancelRecording = () => {
    cancelPendingBlur();
    if (onCancelRecording) onCancelRecording();
    else onPressMic?.();
  };

  const recordingGesture = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .onUpdate((event) => {
      recordingOffsetX.value = Math.max(-90, Math.min(0, event.translationX));
    })
    .onEnd((event) => {
      if (event.translationX < -70) {
        runOnJS(handleCancelRecording)();
      }
      recordingOffsetX.value = withSpring(0, { damping: 20, stiffness: 200 });
    });

  const recordingAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: recordingOffsetX.value }],
  }));

  const cancelPendingBlur = () => {
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
  };

  // Tapping the empty middle of the capsule must land on the field. The
  // glass is a background-only layer (pointerEvents none below), and this
  // wraps only the input zone, so the + and mic/send buttons outside it
  // never also trigger focus.
  const focusInput = () => {
    cancelPendingBlur();
    inputRef.current?.focus();
  };

  const handleFocus = () => {
    cancelPendingBlur();
    setIsFocused(true);
  };

  const handleBlur = () => {
    cancelPendingBlur();
    // Defer collapse briefly so tapping a composer action (Model, +, Send)
    // never shifts or collapses the rectangle before the tap finishes.
    blurTimerRef.current = setTimeout(() => {
      blurTimerRef.current = null;
      setIsFocused(false);
      if (!valueRef.current.trim()) {
        setInputHeight(44);
      }
    }, 180);
  };

  const handlePrimaryPress = () => {
    cancelPendingBlur();
    if (isStreaming) {
      onStopStreaming?.();
      return;
    }
    if (hasContent) {
      onSend();
      setInputHeight(minInputHeight);
      return;
    }
    if (onPressVoiceMode) {
      onPressVoiceMode();
    } else {
      inputRef.current?.focus();
    }
  };

  const handleSelectMode = () => {
    cancelPendingBlur();
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancel', 'Tutor (Educational)', 'Fast (Instant response)', 'Plan (Deep reasoning)', 'Auto (Adaptive)'],
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) onChangeMode?.('Tutor');
          if (buttonIndex === 2) onChangeMode?.('Fast');
          if (buttonIndex === 3) onChangeMode?.('Plan');
          if (buttonIndex === 4) onChangeMode?.('Auto');
        }
      );
    } else {
      const modes: ChatMode[] = ['Tutor', 'Fast', 'Plan', 'Auto'];
      const nextIdx = (modes.indexOf(activeMode) + 1) % modes.length;
      onChangeMode?.(modes[nextIdx]);
    }
  };

  const animatedCapsuleStyle = useAnimatedStyle(() => ({
    borderRadius: interpolate(radiusSV.value, [0, 1], [28, 20]),
  }));

  const animatedBackdropRadiusStyle = useAnimatedStyle(() => ({
    borderRadius: interpolate(radiusSV.value, [0, 1], [28, 20]),
  }));

  const inputFlowAnimatedStyle = useAnimatedStyle(() => {
    const idleRight = interpolate(modeInsetSV.value, [0, 1], [48, 126]);
    return {
      marginLeft: interpolate(expandSV.value, [0, 1], [46, 4]),
      marginRight: interpolate(expandSV.value, [0, 1], [idleRight, 4]),
      marginBottom: interpolate(expandSV.value, [0, 1], [0, 44]),
    };
  });

  const attachmentRow = attachment ? (
    <View style={styles.attachmentRow}>
      {attachment.kind === 'image' && attachment.uri ? (
        <View style={styles.attachmentPreview}>
          <View style={styles.attachmentThumbClip}>
            <Image
              source={{ uri: attachment.uri }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              accessibilityLabel={attachment.name}
            />
          </View>
          {onRemoveAttachment && (
            <TouchableOpacity
              onPressIn={cancelPendingBlur}
              onPress={onRemoveAttachment}
              style={styles.attachmentPreviewRemove}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              pressRetentionOffset={TOUCH_RETENTION}
              accessibilityRole="button"
              accessibilityLabel="Remove attachment"
            >
              <ArlenCloseIcon size={12} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <View style={styles.attachmentChip}>
          <View style={styles.fileIconTile}>
            <ArlenFilesIcon size={18} color={EvoTheme.colors.ink} strokeWidth={ARLEN_ICON_STROKE} />
          </View>
          <Text style={styles.attachmentName} numberOfLines={1}>
            {attachment.name}
          </Text>
          {onRemoveAttachment && (
            <TouchableOpacity
              onPressIn={cancelPendingBlur}
              onPress={onRemoveAttachment}
              style={styles.attachmentRemove}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              pressRetentionOffset={TOUCH_RETENTION}
              accessibilityRole="button"
              accessibilityLabel="Remove attachment"
            >
              <ArlenCloseIcon size={13} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  ) : null;

  const plusButton = (
    <TouchableOpacity
      style={styles.plusButton}
      onPressIn={cancelPendingBlur}
      onPress={onPressPlus}
      activeOpacity={0.65}
      delayPressIn={0}
      hitSlop={{ top: 12, bottom: 12, left: 10, right: 8 }}
      pressRetentionOffset={TOUCH_RETENTION}
      accessibilityRole="button"
      accessibilityLabel="Add attachment or action"
    >
      <ArlenPlusIcon size={22} color="#111111" strokeWidth={ARLEN_ICON_STROKE} />
    </TouchableOpacity>
  );

  const primaryButton = isStreaming || hasContent ? (
    <TouchableOpacity
      style={styles.voiceOrSendButton}
      onPressIn={cancelPendingBlur}
      onPress={handlePrimaryPress}
      activeOpacity={0.8}
      delayPressIn={0}
      hitSlop={{ top: 12, bottom: 12, left: 10, right: 12 }}
      pressRetentionOffset={TOUCH_RETENTION}
      accessibilityRole="button"
      accessibilityLabel={isStreaming ? 'Stop response' : 'Send message'}
    >
      <View style={styles.darkCircle}>
        {isStreaming ? (
          <ArlenStopIcon size={13} color="#FFFFFF" />
        ) : (
          <ArlenSendIcon size={17} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
        )}
      </View>
    </TouchableOpacity>
  ) : (
    <TouchableOpacity
      style={[styles.voiceOrSendButton, isRecording && styles.micRecording]}
      onPressIn={cancelPendingBlur}
      onPress={onPressMic ?? handlePrimaryPress}
      onLongPress={onPressVoiceMode}
      delayLongPress={350}
      activeOpacity={0.7}
      delayPressIn={0}
      hitSlop={{ top: 12, bottom: 12, left: 10, right: 12 }}
      pressRetentionOffset={TOUCH_RETENTION}
      accessibilityRole="button"
      accessibilityLabel="Voice input"
      accessibilityHint="Long press for voice chat"
    >
      <ArlenMicIcon size={21} color={isRecording ? '#FFFFFF' : '#111111'} strokeWidth={ARLEN_ICON_STROKE} />
    </TouchableOpacity>
  );

  return (
    <Animated.View style={[styles.capsule, animatedCapsuleStyle]}>
      {/* One background-only glass layer clipped to the smoothly morphing radius:
          touches always reach the single persistent TextInput and actions above it. */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.glassBackdropClip, animatedBackdropRadiusStyle]}
      >
        <GlassSurface
          glassStyle="regular"
          glassAnimated
          intensity={36}
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.liquidGlassCapsule,
            isRectShape ? styles.liquidGlassRect : styles.liquidGlassCapsuleDefault,
          ]}
        />
      </Animated.View>

      {isRecording ? (
        <GestureDetector gesture={recordingGesture}>
          <Animated.View style={[styles.recordingBar, recordingAnimatedStyle]}>
            <TouchableOpacity
              style={styles.recordingCircle}
              onPressIn={cancelPendingBlur}
              onPress={handleCancelRecording}
              activeOpacity={0.7}
              delayPressIn={0}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              pressRetentionOffset={TOUCH_RETENTION}
              accessibilityRole="button"
              accessibilityLabel="Cancel dictation"
            >
              <ArlenCloseIcon size={17} color="#111111" strokeWidth={ARLEN_ICON_STROKE} />
            </TouchableOpacity>
            <View style={styles.recordingCenter}>
              <Text style={styles.recordingHintText} numberOfLines={1}>
                {recordingHint ?? '< Swipe left to cancel'}
              </Text>
              {!recordingHint && (
              <View style={styles.waveformRow}>
                {WAVE_PATTERN.map((baseHeight, index) => (
                  <View
                    key={index}
                    style={[
                      styles.waveBar,
                      { height: reducedMotion ? baseHeight : WAVE_PATTERN[(index + waveTick) % WAVE_PATTERN.length] },
                    ]}
                  />
                ))}
              </View>
              )}
            </View>
            <TouchableOpacity
              style={styles.recordingCircle}
              onPressIn={cancelPendingBlur}
              onPress={onPressMic}
              activeOpacity={0.7}
              delayPressIn={0}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              pressRetentionOffset={TOUCH_RETENTION}
              accessibilityRole="button"
              accessibilityLabel="Stop dictation"
            >
              <ArlenCheckIcon size={18} color="#111111" strokeWidth={ARLEN_ICON_STROKE} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.recordingSendCircle}
              onPressIn={cancelPendingBlur}
              onPress={() => {
                cancelPendingBlur();
                if (onSendRecording) onSendRecording();
                else onPressMic?.();
              }}
              activeOpacity={0.8}
              delayPressIn={0}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              pressRetentionOffset={TOUCH_RETENTION}
              accessibilityRole="button"
              accessibilityLabel="Send dictation"
            >
              <View style={styles.recordingSendIcon}>
                <ArlenArrowRightIcon size={18} color="#FFFFFF" strokeWidth={ARLEN_ICON_STROKE} />
              </View>
            </TouchableOpacity>
          </Animated.View>
        </GestureDetector>
      ) : (
        <>
      <View style={styles.flowBody}>
        {attachmentRow}

        <Animated.View style={[styles.inputFlowWrap, inputFlowAnimatedStyle]}>
          <Pressable
            style={[styles.inputZone, orbExpanded && styles.inputZoneOrb]}
            onPress={focusInput}
            accessibilityRole="button"
            accessibilityLabel={placeholder}
          >
            <TextInput
              ref={inputRef}
              style={[
                styles.textInput,
                orbExpanded ? styles.textInputOrb : styles.textInputDefault,
                {
                  height: orbExpanded
                    ? Math.min(128, Math.max(56, inputHeight))
                    : Math.min(116, Math.max(44, inputHeight)),
                },
                isMultiline && styles.textInputMultiline,
              ]}
              placeholder={placeholder}
              placeholderTextColor="#8E8E93"
              value={value}
              onChangeText={(nextText) => {
                if (!nextText) setInputHeight(minInputHeight);
                onChangeText(nextText);
              }}
              onFocus={handleFocus}
              onBlur={handleBlur}
              onKeyPress={(e) => {
                if (Platform.OS !== 'web') return;
                const nativeEvent = e.nativeEvent as { key?: string; shiftKey?: boolean };
                const domEvent = e as unknown as { shiftKey?: boolean; preventDefault?: () => void };
                if (nativeEvent.key === 'Enter' && !nativeEvent.shiftKey && !domEvent.shiftKey) {
                  if (hasContent && !isStreaming) {
                    domEvent.preventDefault?.();
                    onSend();
                    setInputHeight(minInputHeight);
                  }
                }
              }}
              multiline
              {...(Platform.OS === 'web' ? { rows: 1 } : {})}
              maxLength={6000}
              scrollEnabled={inputHeight >= 110}
              onContentSizeChange={(e) => {
                if (!value) {
                  if (inputHeight !== minInputHeight) setInputHeight(minInputHeight);
                  return;
                }
                const nextH = Math.max(minInputHeight, Math.ceil(e.nativeEvent.contentSize.height));
                if (Math.abs(nextH - inputHeight) > 2) {
                  setInputHeight(nextH);
                }
              }}
              accessibilityLabel={placeholder}
            />
          </Pressable>
        </Animated.View>
      </View>

      {/* Bottom action bar stays docked at the bottom edge while the container
          morphs smoothly between an idle 56pt pill and an active rectangle. */}
      <View style={styles.actionBar} pointerEvents="box-none">
        {plusButton}

        {orbExpanded && modelLabel ? (
          <Animated.View
            entering={reducedMotion ? undefined : FadeIn.duration(160)}
            style={styles.modelPillWrap}
          >
            <TouchableOpacity
              onPressIn={cancelPendingBlur}
              onPress={onPressModel}
              activeOpacity={0.7}
              delayPressIn={0}
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
              pressRetentionOffset={TOUCH_RETENTION}
              accessibilityRole="button"
              accessibilityLabel={`Model selector, currently ${modelLabel}`}
            >
              <View style={styles.modelPill}>
                <Text style={styles.modelPillText} numberOfLines={1}>
                  {modelLabel}
                </Text>
                <ArlenChevronDownIcon size={14} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
              </View>
            </TouchableOpacity>
          </Animated.View>
        ) : null}

        <View style={styles.headerSpacer} pointerEvents="none" />

        <View style={styles.rightGroup} pointerEvents="box-none">
          {showModePill && (
            <TouchableOpacity
              onPressIn={cancelPendingBlur}
              onPress={handleSelectMode}
              activeOpacity={0.7}
              delayPressIn={0}
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 6 }}
              pressRetentionOffset={TOUCH_RETENTION}
              accessibilityRole="button"
              accessibilityLabel={`Select mode, currently ${activeMode}`}
            >
              <View style={styles.modePill}>
                <Text style={styles.modeText}>{activeMode}</Text>
                <ArlenChevronDownIcon size={14} color={EvoTheme.colors.secondary} strokeWidth={ARLEN_ICON_STROKE} />
              </View>
            </TouchableOpacity>
          )}

          {primaryButton}
        </View>
      </View>
        </>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  capsule: {
    position: 'relative',
    borderRadius: 28,
    borderCurve: 'continuous',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
  glassBackdropClip: {
    overflow: 'hidden',
    borderCurve: 'continuous',
  },
  liquidGlassCapsule: {
    borderRadius: 28,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20, 20, 25, 0.09)',
    overflow: 'hidden',
  },
  liquidGlassCapsuleDefault: {
    borderRadius: 28,
  },
  liquidGlassRect: {
    borderRadius: 20,
  },
  flowBody: {
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  inputFlowWrap: {
    justifyContent: 'center',
  },
  actionBar: {
    position: 'absolute',
    left: 6,
    right: 6,
    bottom: 6,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
  },
  modelPillWrap: {
    marginLeft: 4,
  },
  headerSpacer: {
    flex: 1,
  },
  modelPill: {
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: '#EFEFF1',
    maxWidth: 220,
  },
  modelPillText: {
    fontSize: 13,
    fontWeight: '500',
    color: EvoTheme.colors.ink,
    flexShrink: 1,
  },
  attachmentRow: {
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 4,
    flexDirection: 'row',
  },
  attachmentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 6,
    maxWidth: '90%',
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20, 20, 25, 0.08)',
  },
  attachmentName: {
    fontSize: 12.5,
    fontWeight: '500',
    color: EvoTheme.colors.ink,
    flexShrink: 1,
  },
  attachmentRemove: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachmentPreview: {
    width: 56,
    height: 56,
  },
  attachmentThumbClip: {
    flex: 1,
    borderRadius: 14,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: '#E9E9EE',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.10)',
  },
  attachmentPreviewRemove: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#101010',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  fileIconTile: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputZone: {
    minHeight: 44,
    justifyContent: 'center',
  },
  inputZoneOrb: {
    minHeight: 56,
    justifyContent: 'flex-start',
  },
  textInput: {
    alignSelf: 'stretch',
    fontSize: 16.5,
    lineHeight: 22,
    fontWeight: '400',
    color: EvoTheme.colors.ink,
    marginLeft: 4,
    marginRight: 6,
    paddingTop: 11,
    paddingBottom: 11,
    textAlignVertical: 'center',
    ...Platform.select({
      android: { includeFontPadding: false },
      web: { outlineStyle: 'none', outlineWidth: 0 } as unknown as object,
      default: {},
    }),
  },
  textInputMultiline: {
    textAlignVertical: 'top',
    paddingTop: 11,
    paddingBottom: 11,
  },
  textInputDefault: {},
  textInputOrb: {
    marginLeft: 6,
    marginRight: 6,
    paddingTop: 8,
    paddingBottom: 4,
    textAlignVertical: 'top',
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modePill: {
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.66)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20, 20, 25, 0.08)',
  },
  modeText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: EvoTheme.colors.ink,
  },
  voiceOrSendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micRecording: {
    backgroundColor: EvoTheme.colors.danger,
  },
  darkCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
    minHeight: 60,
  },
  recordingCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(240, 240, 243, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  recordingSendCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  recordingSendIcon: {
    transform: [{ rotate: '-90deg' }],
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingCenter: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  recordingHintText: {
    fontSize: 13,
    color: EvoTheme.colors.secondary,
    flexShrink: 1,
  },
  waveformRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  waveBar: {
    width: 3,
    borderRadius: 2,
    backgroundColor: '#C7C7CC',
  },
});
