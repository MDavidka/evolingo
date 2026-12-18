import Tts from 'react-native-tts';

export interface SpeechOptions {
  language?: string;
  rate?: number;
  pitch?: number;
  onDone?: () => void;
  onStopped?: () => void;
  onError?: (err: unknown) => void;
}

export function speak(text: string, options?: SpeechOptions): void {
  try {
    if (options?.language) Tts.setDefaultLanguage(options.language).catch(() => {});
    if (typeof options?.rate === 'number') Tts.setDefaultRate(options.rate).catch(() => {});
    Tts.speak(text);
  } catch (err) {
    options?.onError?.(err);
  }
}

export async function stop(): Promise<void> {
  try {
    await Tts.stop();
  } catch {}
}
