import { Platform } from 'react-native';

export interface DictationController {
  stop: () => void;
  abort: () => void;
}

export interface DictationCallbacks {
  onText: (text: string) => void;
  onError?: (error: string) => void;
}

/**
 * Bare React Native dictation entry point.
 * Expo modules (expo-constants, expo-speech-recognition) have been removed.
 * Returns null on native until a bare speech-recognition native module is linked.
 */
export async function startDictation(
  _callbacks: DictationCallbacks
): Promise<DictationController | null> {
  if (Platform.OS === 'web') {
    return null;
  }
  return null;
}
