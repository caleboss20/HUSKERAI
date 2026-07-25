import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { Audio } from 'expo-av';
import Constants from 'expo-constants';

export type VoiceStatus = 'idle' | 'listening' | 'processing';

type SpeechModule = {
  ExpoSpeechRecognitionModule: {
    isRecognitionAvailable: () => boolean;
    requestPermissionsAsync: () => Promise<{ granted: boolean }>;
    start: (options: Record<string, unknown>) => void;
    stop: () => void;
    abort: () => void;
    addListener: (
      event: string,
      cb: (payload: any) => void,
    ) => { remove: () => void };
  };
};

function isExpoGo() {
  return Constants.appOwnership === 'expo';
}

function loadSpeechModule(): SpeechModule | null {
  // Expo Go does not ship this native module (except web)
  if (isExpoGo() && Platform.OS !== 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-speech-recognition') as SpeechModule;
  } catch {
    return null;
  }
}

type Options = {
  onTranscript: (text: string, isFinal: boolean) => void;
  onError?: (message: string) => void;
  /** When native STT is unavailable, parent enables WebView speech */
  onNeedWebSpeech?: (needed: boolean) => void;
};

export function useVoiceDictation({
  onTranscript,
  onError,
  onNeedWebSpeech,
}: Options) {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const listenersRef = useRef<{ remove: () => void }[]>([]);
  const modeRef = useRef<'native' | 'web' | null>(null);

  const cleanupListeners = () => {
    listenersRef.current.forEach((l) => l.remove());
    listenersRef.current = [];
  };

  const stop = useCallback(() => {
    const speech = loadSpeechModule();
    if (modeRef.current === 'native' && speech) {
      try {
        speech.ExpoSpeechRecognitionModule.stop();
      } catch {
        // ignore
      }
    }
    cleanupListeners();
    onNeedWebSpeech?.(false);
    modeRef.current = null;
    setStatus('idle');
  }, [onNeedWebSpeech]);

  const startNative = useCallback(async () => {
    const speech = loadSpeechModule();
    if (!speech) return false;

    try {
      if (!speech.ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        return false;
      }

      const permission =
        await speech.ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        onError?.('Please allow microphone & speech');
        return false;
      }

      cleanupListeners();

      listenersRef.current.push(
        speech.ExpoSpeechRecognitionModule.addListener('result', (event) => {
          const results = (event?.results ?? []) as {
            transcript?: string;
          }[];
          const text = results
            .map((r) => r?.transcript ?? '')
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          if (!text) return;
          const isFinal = Boolean(event?.isFinal);
          onTranscript(text, isFinal);
        }),
      );

      listenersRef.current.push(
        speech.ExpoSpeechRecognitionModule.addListener('error', (event) => {
          const code = String(event?.error ?? '');
          if (code === 'no-speech' || code === 'aborted') return;
          onError?.('Could not hear clearly. Try again.');
          setStatus('idle');
          modeRef.current = null;
        }),
      );

      listenersRef.current.push(
        speech.ExpoSpeechRecognitionModule.addListener('end', () => {
          setStatus('idle');
          modeRef.current = null;
        }),
      );

      speech.ExpoSpeechRecognitionModule.start({
        lang: 'en-US',
        interimResults: true,
        continuous: true,
        contextualStrings: [
          'husk',
          'husks',
          'cocoa',
          'grade',
          'biochar',
          'compost',
          'animal feed',
        ],
      });

      modeRef.current = 'native';
      setStatus('listening');
      return true;
    } catch {
      cleanupListeners();
      return false;
    }
  }, [onError, onTranscript]);

  const start = useCallback(async () => {
    setStatus('processing');

    const mic = await Audio.requestPermissionsAsync();
    if (!mic.granted) {
      setStatus('idle');
      onError?.('Please allow microphone to speak your question');
      return;
    }

    const ok = await startNative();
    if (ok) return;

    // Fallback: WebView speech (Expo Go / web)
    modeRef.current = 'web';
    setStatus('listening');
    onNeedWebSpeech?.(true);
  }, [startNative, onNeedWebSpeech, onError]);

  const toggle = useCallback(async () => {
    if (status === 'listening' || status === 'processing') {
      stop();
      return;
    }
    await start();
  }, [status, stop, start]);

  useEffect(() => {
    return () => {
      cleanupListeners();
      onNeedWebSpeech?.(false);
      const speech = loadSpeechModule();
      try {
        speech?.ExpoSpeechRecognitionModule.abort();
      } catch {
        // ignore
      }
    };
  }, [onNeedWebSpeech]);

  return {
    status,
    isListening: status === 'listening',
    toggle,
    stop,
    setPartialFromWeb: (text: string, isFinal: boolean) => {
      onTranscript(text, isFinal);
    },
  };
}
