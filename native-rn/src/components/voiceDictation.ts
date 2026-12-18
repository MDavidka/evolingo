import { Platform } from 'react-native';

/**
 * Real speech-to-text dictation.
 *
 * Native (iOS/Android): expo-speech-recognition — requests the real
 * microphone + speech-recognition permissions, then streams interim and
 * final transcripts. Web: the browser SpeechRecognition API. Returns null
 * where no recognizer exists, so callers show an honest hint instead of
 * faking a transcript.
 */
export interface DictationController {
  stop: () => void;
  abort: () => void;
}

export interface DictationCallbacks {
  /** Committed finals plus the live interim text, ready to append to a draft. */
  onText: (text: string) => void;
  onError?: (error: string) => void;
}

interface NativeResultEvent {
  isFinal: boolean;
  results?: { transcript?: string }[];
}
interface NativeErrorEvent {
  error?: string;
}
interface NativeSpeechModule {
  start: (options: Record<string, unknown>) => void;
  stop: () => void;
  abort: () => void;
  requestPermissionsAsync: () => Promise<{ status?: string }>;
  isRecognitionAvailable?: () => boolean;
  addListener: (
    event: string,
    callback: (event: never) => void
  ) => { remove: () => void } | undefined;
}

function deviceLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || 'en-US';
  } catch {
    return 'en-US';
  }
}

async function startNativeDictation(
  callbacks: DictationCallbacks
): Promise<DictationController | null> {
  // Expo Go (storeClient) does not include custom native modules like expo-speech-recognition.
  // Skip requiring it so Metro/requireNativeModule doesn't throw an uncaught redbox.
  try {
    const Constants = require('expo-constants').default as
      | { executionEnvironment?: string; appOwnership?: string }
      | undefined;
    if (
      Constants?.executionEnvironment === 'storeClient' ||
      Constants?.appOwnership === 'expo'
    ) {
      return null;
    }
  } catch {}

  let native: NativeSpeechModule | undefined;
  try {
    const mod = require('expo-speech-recognition') as {
      ExpoSpeechRecognitionModule?: NativeSpeechModule;
    };
    native = mod?.ExpoSpeechRecognitionModule;
  } catch {
    return null;
  }
  if (!native || typeof native.start !== 'function' || typeof native.addListener !== 'function') {
    return null;
  }
  try {
    if (native.isRecognitionAvailable && !native.isRecognitionAvailable()) return null;
  } catch {
    return null;
  }

  const permission = await native.requestPermissionsAsync().catch(() => null);
  if (!permission || permission.status !== 'granted') {
    callbacks.onError?.('not-allowed');
    return { stop: () => {}, abort: () => {} };
  }

  let committed = '';
  let stopped = false;
  const subscriptions: { remove: () => void }[] = [];
  const cleanup = () => {
    subscriptions.forEach((sub) => {
      try {
        sub.remove();
      } catch {}
    });
    subscriptions.length = 0;
  };
  const resultSub = native.addListener('result', (event: NativeResultEvent) => {
    const transcript = event.results?.[0]?.transcript ?? '';
    if (event.isFinal) committed += transcript;
    callbacks.onText(`${committed}${event.isFinal ? '' : transcript}`.trim());
  });
  if (resultSub) subscriptions.push(resultSub);
  const errorSub = native.addListener('error', (event: NativeErrorEvent) => {
    callbacks.onError?.(event.error ?? 'Dictation unavailable');
  });
  if (errorSub) subscriptions.push(errorSub);

  try {
    native.start({ lang: deviceLocale(), interimResults: true, continuous: true });
  } catch {
    cleanup();
    return null;
  }

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      cleanup();
      try {
        native?.stop();
      } catch {}
    },
    abort: () => {
      if (stopped) return;
      stopped = true;
      cleanup();
      try {
        native?.abort();
      } catch {}
    },
  };
}

interface RecognitionResultItem {
  transcript: string;
}
interface RecognitionResultList {
  length: number;
  [index: number]: { isFinal: boolean; [index: number]: RecognitionResultItem };
}
interface RecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { resultIndex: number; results: RecognitionResultList }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function startWebDictation(callbacks: DictationCallbacks): DictationController | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  const Ctor = (w.webkitSpeechRecognition ?? w.SpeechRecognition) as
    | (new () => RecognitionLike)
    | undefined;
  if (!Ctor) return null;

  const rec = new Ctor();
  let stopped = false;
  let committed = '';

  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US';
  rec.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (!result) continue;
      const text = result[0]?.transcript ?? '';
      if (result.isFinal) committed += text;
      else interim += text;
    }
    callbacks.onText(`${committed}${interim}`.trim());
  };
  rec.onerror = (event) => {
    callbacks.onError?.(event.error ?? 'Dictation unavailable');
  };
  rec.onend = () => {
    // Browsers end continuous recognition on long silences; restart until
    // the user confirms, cancels, or sends from the recording bar.
    if (!stopped) {
      try {
        rec.start();
      } catch {
        // Already running or restarting is not allowed; next tap retries.
      }
    }
  };

  try {
    rec.start();
  } catch {
    return null;
  }

  return {
    stop: () => {
      stopped = true;
      try {
        rec.stop();
      } catch {}
    },
    abort: () => {
      stopped = true;
      try {
        rec.abort();
      } catch {}
    },
  };
}

export async function startDictation(
  callbacks: DictationCallbacks
): Promise<DictationController | null> {
  if (Platform.OS !== 'web') {
    return startNativeDictation(callbacks);
  }
  return startWebDictation(callbacks);
}
