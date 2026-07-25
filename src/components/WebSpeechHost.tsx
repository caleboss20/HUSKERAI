import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

type Props = {
  active: boolean;
  onTranscript: (text: string, isFinal: boolean) => void;
  onError: (message: string) => void;
  onReadyChange?: (ready: boolean) => void;
};

const SPEECH_HTML = `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <script>
      (function () {
        function post(payload) {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify(payload));
          }
        }

        var SpeechRecognition =
          window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
          post({ type: 'unsupported' });
          return;
        }

        var recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';
        recognition.maxAlternatives = 1;

        recognition.onstart = function () {
          post({ type: 'start' });
        };

        recognition.onresult = function (event) {
          var transcript = '';
          var isFinal = false;
          for (var i = event.resultIndex; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
            if (event.results[i].isFinal) isFinal = true;
          }
          post({ type: 'result', transcript: transcript, isFinal: isFinal });
        };

        recognition.onerror = function (event) {
          post({ type: 'error', error: event.error || 'speech-error' });
        };

        recognition.onend = function () {
          post({ type: 'end' });
        };

        try {
          recognition.start();
        } catch (e) {
          post({ type: 'error', error: 'start-failed' });
        }

        window.__stopHuskerSpeech = function () {
          try { recognition.stop(); } catch (e) {}
        };
      })();
    </script>
  </body>
</html>
`;

/** Hidden WebView that uses the browser Speech API (works in many Expo Go devices). */
export function WebSpeechHost({
  active,
  onTranscript,
  onError,
  onReadyChange,
}: Props) {
  const webRef = useRef<WebView>(null);

  useEffect(() => {
    if (!active) onReadyChange?.(false);
  }, [active, onReadyChange]);

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const data = JSON.parse(event.nativeEvent.data) as {
          type: string;
          transcript?: string;
          isFinal?: boolean;
          error?: string;
        };

        if (data.type === 'start') {
          onReadyChange?.(true);
          return;
        }
        if (data.type === 'result' && data.transcript) {
          onTranscript(data.transcript.trim(), Boolean(data.isFinal));
          return;
        }
        if (data.type === 'unsupported') {
          onError('Voice typing is not supported on this device');
          onReadyChange?.(false);
          return;
        }
        if (data.type === 'error') {
          if (data.error === 'no-speech' || data.error === 'aborted') return;
          onError('Could not hear clearly. Try again.');
          onReadyChange?.(false);
        }
      } catch {
        // ignore malformed messages
      }
    },
    [onError, onReadyChange, onTranscript],
  );

  if (!active) return null;

  return (
    <View style={styles.host} pointerEvents="none">
      <WebView
        ref={webRef}
        source={{ html: SPEECH_HTML, baseUrl: 'https://localhost' }}
        onMessage={onMessage}
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grant"
        allowsInlineMediaPlayback
        javaScriptEnabled
        originWhitelist={['*']}
        style={styles.webview}
      />
    </View>
  );
}

export function canTryWebSpeech() {
  if (Platform.OS === 'web') return true;
  return Constants.appOwnership === 'expo';
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    overflow: 'hidden',
  },
  webview: {
    width: 1,
    height: 1,
    opacity: 0,
  },
});
