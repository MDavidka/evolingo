import { Platform } from 'react-native';
import { useAnimatedKeyboard, useSharedValue, type SharedValue } from 'react-native-reanimated';

function useNativeKeyboardHeight(): SharedValue<number> {
  return useAnimatedKeyboard().height;
}

function useWebKeyboardHeight(): SharedValue<number> {
  return useSharedValue(0);
}

/**
 * Returns a Reanimated SharedValue tracking keyboard height on native platforms
 * and a static 0 SharedValue on web to avoid unsupported useAnimatedKeyboard warnings.
 */
export const useKeyboardHeight: () => SharedValue<number> =
  Platform.OS === 'web' ? useWebKeyboardHeight : useNativeKeyboardHeight;
