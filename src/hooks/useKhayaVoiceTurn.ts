import { useCallback, useEffect, useRef, useState } from 'react';
import { Audio } from 'expo-av';
import {
  fetchVoiceLanguages,
  postVoiceTurn,
  type KhayaLanguage,
  type VoiceTurnResult,
} from '../api/voice';

export type KhayaVoiceStatus = 'idle' | 'listening' | 'processing' | 'playing';

type Options = {
  language?: string;
  onTranscript?: (text: string) => void;
  onTurnComplete?: (result: VoiceTurnResult) => void;
  onError?: (message: string) => void;
  autoPlayReply?: boolean;
};

const RECORDING_OPTIONS: Audio.RecordingOptions = {
  isMeteringEnabled: true,
  android: {
    extension: '.m4a',
    outputFormat: Audio.AndroidOutputFormat.MPEG_4,
    audioEncoder: Audio.AndroidAudioEncoder.AAC,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 128000,
  },
  ios: {
    extension: '.wav',
    outputFormat: Audio.IOSOutputFormat.LINEARPCM,
    audioQuality: Audio.IOSAudioQuality.HIGH,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 256000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/webm',
    bitsPerSecond: 128000,
  },
};

export function useKhayaVoiceTurn({
  language = 'tw',
  onTranscript,
  onTurnComplete,
  onError,
  autoPlayReply = true,
}: Options = {}) {
  const [status, setStatus] = useState<KhayaVoiceStatus>('idle');
  const [languages, setLanguages] = useState<KhayaLanguage[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState(language);
  const [lastResult, setLastResult] = useState<VoiceTurnResult | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const languageRef = useRef(selectedLanguage);

  useEffect(() => {
    languageRef.current = selectedLanguage;
  }, [selectedLanguage]);

  useEffect(() => {
    setSelectedLanguage(language);
  }, [language]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await fetchVoiceLanguages();
        if (cancelled) return;
        setLanguages(list);
        if (list.length && !list.some((l) => l.code === languageRef.current)) {
          const twi =
            list.find((l) => /^(tw|twi|aka)$/i.test(l.code)) ||
            list.find((l) => /twi/i.test(l.name)) ||
            list[0];
          if (twi) setSelectedLanguage(twi.code);
        }
      } catch {
        if (!cancelled) {
          setLanguages([{ code: 'tw', name: 'Asante Twi' }]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const unloadSound = useCallback(async () => {
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync();
      } catch {
        // ignore
      }
      try {
        await soundRef.current.unloadAsync();
      } catch {
        // ignore
      }
      soundRef.current = null;
    }
  }, []);

  const playReplyAudio = useCallback(
    async (result: VoiceTurnResult) => {
      if (!result.replyAudioBase64) return;
      await unloadSound();
      const mime = result.replyAudioContentType || 'audio/mpeg';
      const uri = `data:${mime};base64,${result.replyAudioBase64}`;
      setStatus('playing');
      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true },
      );
      soundRef.current = sound;
      sound.setOnPlaybackStatusUpdate((playback) => {
        if (!playback.isLoaded) return;
        if (playback.didJustFinish) {
          setStatus('idle');
        }
      });
    },
    [unloadSound],
  );

  const stopRecordingInternal = useCallback(async (): Promise<string | null> => {
    const recording = recordingRef.current;
    recordingRef.current = null;
    if (!recording) return null;
    try {
      await recording.stopAndUnloadAsync();
    } catch {
      // already stopped
    }
    return recording.getURI();
  }, []);

  const start = useCallback(async () => {
    try {
      await unloadSound();
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        onError?.('Please allow microphone to speak your question');
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });

      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(RECORDING_OPTIONS);
      await recording.startAsync();
      recordingRef.current = recording;
      setStatus('listening');
      setLastResult(null);
    } catch (e) {
      setStatus('idle');
      onError?.(
        e instanceof Error ? e.message : 'Could not start microphone recording',
      );
    }
  }, [onError, unloadSound]);

  const stopAndProcess = useCallback(async () => {
    setStatus('processing');
    const uri = await stopRecordingInternal();
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
      });
    } catch {
      // ignore
    }

    if (!uri) {
      setStatus('idle');
      onError?.('No audio recorded. Tap the mic and speak again.');
      return null;
    }

    try {
      const result = await postVoiceTurn(uri, languageRef.current);
      setLastResult(result);
      onTranscript?.(result.transcript);
      onTurnComplete?.(result);
      if (autoPlayReply && result.replyAudioBase64) {
        try {
          await playReplyAudio(result);
        } catch {
          setStatus('idle');
          onError?.('Got a reply but could not play the audio');
        }
      } else {
        setStatus('idle');
      }
      return result;
    } catch (e) {
      setStatus('idle');
      const message =
        e instanceof Error
          ? e.message
          : 'Voice in Twi needs connection to the Husker backend';
      onError?.(message);
      return null;
    }
  }, [
    autoPlayReply,
    onError,
    onTranscript,
    onTurnComplete,
    playReplyAudio,
    stopRecordingInternal,
  ]);

  const stop = useCallback(async () => {
    if (status === 'listening') {
      await stopAndProcess();
      return;
    }
    await stopRecordingInternal();
    await unloadSound();
    setStatus('idle');
  }, [status, stopAndProcess, stopRecordingInternal, unloadSound]);

  const toggle = useCallback(async () => {
    if (status === 'listening') {
      await stopAndProcess();
      return;
    }
    if (status === 'processing' || status === 'playing') {
      await unloadSound();
      setStatus('idle');
      return;
    }
    await start();
  }, [status, start, stopAndProcess, unloadSound]);

  useEffect(() => {
    return () => {
      void stopRecordingInternal();
      void unloadSound();
    };
  }, [stopRecordingInternal, unloadSound]);

  return {
    status,
    isListening: status === 'listening',
    isProcessing: status === 'processing',
    isPlaying: status === 'playing',
    languages,
    selectedLanguage,
    setSelectedLanguage,
    lastResult,
    toggle,
    start,
    stop,
    playReplyAudio,
  };
}
