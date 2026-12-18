import React, { useCallback } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  SlideInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  playOrbHaptic,
  type HapticsProfile,
  type OrbHapticEvent,
} from '../utils/orbHaptics';

export interface TactilePressableProps extends PressableProps {
  haptic?: OrbHapticEvent | null;
  hapticsEnabled?: boolean;
  hapticsProfile?: HapticsProfile;
  staticScale?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  children: PressableProps['children'];
}

/**
 * Tactile pressable with a 0.96 press scale (120ms/160ms) and semantic HIG haptics.
 * Disabled controls stay at scale 1 and never fire haptics.
 */
export const TactilePressable: React.FC<TactilePressableProps> = ({
  haptic = 'tap',
  hapticsEnabled = true,
  hapticsProfile = 'balanced',
  staticScale = false,
  disabled,
  containerStyle,
  onPress,
  onPressIn,
  onPressOut,
  onLongPress,
  accessibilityRole,
  accessibilityLabel,
  accessibilityState,
  accessibilityHint,
  children,
  ...rest
}) => {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = (e: GestureResponderEvent) => {
    if (!disabled && !staticScale && !reducedMotion) {
      scale.value = withTiming(0.96, { duration: 70 });
    }
    onPressIn?.(e);
  };

  const handlePressOut = (e: GestureResponderEvent) => {
    if (!staticScale && !reducedMotion) {
      scale.value = withTiming(1, { duration: 120 });
    }
    onPressOut?.(e);
  };

  const handlePress = (e: GestureResponderEvent) => {
    if (disabled) return;
    if (haptic) {
      playOrbHaptic(haptic, hapticsEnabled, hapticsProfile);
    }
    onPress?.(e);
  };

  const handleLongPress = (e: GestureResponderEvent) => {
    if (disabled || !onLongPress) return;
    playOrbHaptic('longPress', hapticsEnabled, hapticsProfile);
    onLongPress(e);
  };

  return (
    <Animated.View style={[containerStyle, animatedStyle]}>
      <Pressable
        disabled={disabled}
        pressRetentionOffset={{ top: 18, bottom: 18, left: 18, right: 18 }}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
        onLongPress={onLongPress ? handleLongPress : undefined}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={accessibilityState}
        accessibilityHint={accessibilityHint}
        {...rest}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
};

export interface OrbSheetProps {
  visible: boolean;
  onClose: () => void;
  backdropLabel?: string;
  insetsTop?: number;
  fullHeight?: boolean;
  keyboardAvoiding?: boolean;
  hapticsEnabled?: boolean;
  hapticsProfile?: HapticsProfile;
  cardStyle?: StyleProp<ViewStyle>;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Unified static sheet presentation. A sheet is a fixed stop: it anchors to
 * the bottom edge (or the top safe area for full-height pages), sizes to its
 * content, and stays put. It is never dragged and its content never scrolls;
 * dismissal is backdrop tap, close button, or system back.
 */
export const OrbSheet: React.FC<OrbSheetProps> = ({
  visible,
  onClose,
  backdropLabel = 'Dismiss sheet',
  insetsTop = 0,
  fullHeight = false,
  keyboardAvoiding = false,
  hapticsEnabled = true,
  hapticsProfile = 'balanced',
  cardStyle,
  header,
  footer,
  children,
}) => {
  const reducedMotion = useReducedMotion();

  const handleDirectClose = useCallback(() => {
    playOrbHaptic('sheetDismiss', hapticsEnabled, hapticsProfile);
    onClose();
  }, [hapticsEnabled, hapticsProfile, onClose]);

  if (!visible) return null;

  const topClearance = Math.max(insetsTop + 52, 68);
  const enteringAnim = reducedMotion
    ? FadeIn.duration(160)
    : SlideInDown.springify().damping(32).stiffness(380).mass(0.9);

  const sheetBody = (
    <View
      style={[
        styles.sheetWrap,
        fullHeight ? styles.sheetWrapFull : styles.sheetWrapSnug,
        { paddingTop: topClearance },
      ]}
    >
      <View style={styles.backdropDim} pointerEvents="none" />
      <Pressable
        onPress={handleDirectClose}
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={backdropLabel}
      />
      <Animated.View
        entering={enteringAnim}
        style={[fullHeight ? styles.enterFull : styles.enterSnug]}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.cardBase,
            fullHeight ? styles.cardFull : styles.cardSnug,
            cardStyle,
          ]}
        >
          {header}
          {children}
          {footer}
        </View>
      </Animated.View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={handleDirectClose}
    >
      <GestureHandlerRootView style={styles.modalRoot}>
        {keyboardAvoiding ? (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalRoot}
          >
            {sheetBody}
          </KeyboardAvoidingView>
        ) : (
          sheetBody
        )}
      </GestureHandlerRootView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  sheetWrap: {
    flex: 1,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  sheetWrapFull: {
    justifyContent: 'flex-start',
  },
  sheetWrapSnug: {
    justifyContent: 'flex-end',
  },
  backdropDim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(18, 18, 22, 0.22)',
  },
  enterFull: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  enterSnug: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '92%',
    alignSelf: 'center',
  },
  cardBase: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 38,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.06)',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.16,
    shadowRadius: 32,
    elevation: 16,
  },
  cardFull: {
    flex: 1,
  },
  cardSnug: {
    maxHeight: '100%',
  },
});
