import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { HuskerBotAvatar } from '../components/HuskerBotAvatar';
import { WebSpeechHost } from '../components/WebSpeechHost';
import { useApp } from '../context/AppContext';
import { useVoiceDictation } from '../hooks/useVoiceDictation';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { RootStackParamList } from '../navigation/types';

/**
 * One-screen voice gate — no scroll. Everything visible at once for farmers.
 */
export function ChatGateScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { height } = useWindowDimensions();
  const compact = height < 740;
  const botSize = compact ? 100 : 118;
  const micSize = compact ? 78 : 88;

  const { leaveChat, enterChat } = useApp();
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [transcript, setTranscript] = useState('');
  const [webSpeechActive, setWebSpeechActive] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const micPulse = useRef(new Animated.Value(1)).current;
  const fadeIn = useRef(new Animated.Value(0)).current;

  const showToast = useCallback(
    (text: string) => {
      setToast(text);
      toastOpacity.setValue(0);
      Animated.sequence([
        Animated.timing(toastOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.delay(1600),
        Animated.timing(toastOpacity, {
          toValue: 0,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start(() => setToast(null));
    },
    [toastOpacity],
  );

  const {
    isListening,
    toggle: toggleVoice,
    stop: stopVoice,
    setPartialFromWeb,
  } = useVoiceDictation({
    onTranscript: (text) => setTranscript(text),
    onError: (message) => showToast(message),
    onNeedWebSpeech: setWebSpeechActive,
  });

  useEffect(() => {
    Animated.timing(fadeIn, {
      toValue: 1,
      duration: 380,
      useNativeDriver: true,
    }).start();
  }, [fadeIn]);

  useEffect(() => {
    if (!isListening) {
      micPulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(micPulse, {
          toValue: 1.1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(micPulse, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [isListening, micPulse]);

  const openChatWithVoice = () => {
    const text = transcript.trim();
    if (isListening) stopVoice();
    if (!text) {
      showToast('Tap the big mic and speak first');
      return;
    }
    enterChat(text);
  };

  const openChatToType = () => {
    if (isListening) stopVoice();
    enterChat(transcript.trim() || null);
  };

  const handleBack = () => {
    if (isListening) stopVoice();
    leaveChat();
    navigation.navigate('Main');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <Pressable
        style={styles.backBtn}
        onPress={handleBack}
        accessibilityLabel="Go back"
      >
        <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
      </Pressable>

      <Animated.View style={[styles.screen, { opacity: fadeIn }]}>
        <View style={styles.topBlock}>
          <Text style={styles.brand}>HuskerAI</Text>

          <View
            style={[
              styles.botWrap,
              {
                width: scale(botSize + 28),
                height: scale(botSize + 28),
              },
            ]}
          >
            <View style={styles.botGlow} />
            <HuskerBotAvatar
              size={botSize}
              bounceHeight={compact ? 12 : 16}
              bounceDuration={1800}
            />
          </View>

          <Text style={styles.title}>Bisa Me Wo Cocoa hono ns3m nyinaa</Text>
          <Text style={styles.subtitle}>
            Tap the mic. Speak simply. We write your words for you.
          </Text>
        </View>

        <View style={styles.midBlock}>
          <Pressable
            onPress={() => void toggleVoice()}
            accessibilityRole="button"
            accessibilityLabel={
              isListening ? 'Stop listening' : 'Speak your question'
            }
          >
            <Animated.View
              style={[
                styles.micBtn,
                {
                  width: moderateScale(micSize),
                  height: moderateScale(micSize),
                  borderRadius: moderateScale(micSize / 2),
                },
                isListening && styles.micBtnActive,
                { transform: [{ scale: micPulse }] },
              ]}
            >
              <Ionicons
                name={isListening ? 'stop' : 'mic'}
                size={moderateScale(compact ? 34 : 38)}
                color="#FFFFFF"
              />
            </Animated.View>
          </Pressable>

          <Text style={styles.micLabel}>
            {isListening ? 'Listening… tap to stop' : 'Tap to speak'}
          </Text>

          {transcript ? (
            <View style={styles.transcriptBox}>
              <Text style={styles.transcriptLabel}>Your words</Text>
              <Text style={styles.transcriptText} numberOfLines={3}>
                {transcript}
              </Text>
            </View>
          ) : (
            <Text style={styles.hint}>
              Try: “How do I dry Grade B husks?”
            </Text>
          )}
        </View>

        <View style={styles.bottomBlock}>
          <Pressable
            style={[
              styles.primaryBtn,
              !transcript.trim() && styles.primaryBtnDisabled,
            ]}
            onPress={openChatWithVoice}
            disabled={!transcript.trim()}
          >
            <Text style={styles.primaryBtnText}>Send to HuskerAI</Text>
          </Pressable>

          <Pressable style={styles.secondaryBtn} onPress={openChatToType}>
            <Text style={styles.secondaryBtnText}>Type instead</Text>
          </Pressable>
        </View>
      </Animated.View>

      <WebSpeechHost
        active={webSpeechActive}
        onTranscript={(text) => setPartialFromWeb(text, false)}
        onError={(message) => {
          showToast(message);
          stopVoice();
        }}
      />

      {toast ? (
        <Animated.View style={[styles.toast, { opacity: toastOpacity }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  const gateBg = theme.mode === 'dark' ? '#000000' : theme.splash;

  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: gateBg,
    },
    backBtn: {
      position: 'absolute',
      top: verticalScale(50),
      left: scale(16),
      zIndex: 2,
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(20),
      backgroundColor: 'rgba(255,255,255,0.16)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    screen: {
      flex: 1,
      paddingTop: verticalScale(56),
      paddingBottom: verticalScale(20),
      paddingHorizontal: scale(24),
      justifyContent: 'space-between',
    },
    topBlock: {
      alignItems: 'center',
    },
    brand: {
      color: '#FFFFFF',
      fontSize: moderateScale(18),
      fontWeight: '800',
      marginBottom: verticalScale(14),
    },
    botWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: verticalScale(12),
    },
    botGlow: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 999,
      backgroundColor: 'rgba(183,227,59,0.14)',
    },
    title: {
      color: '#FFFFFF',
      fontSize: moderateScale(28),
      fontWeight: '800',
      textAlign: 'center',
      lineHeight: scale(37),
      marginBottom: verticalScale(6),
    },
    subtitle: {
      color: 'rgba(255,255,255,0.75)',
      fontSize: moderateScale(13),
      lineHeight: moderateScale(19),
      textAlign: 'center',
      maxWidth: scale(280),
    },
    midBlock: {
      alignItems: 'center',
      paddingVertical: verticalScale(4),
    },
    micBtn: {
      backgroundColor: theme.mode === 'dark' ? '#1A1A1A' : '#3d5c14',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 4,
      borderColor: 'rgba(183,227,59,0.45)',
    },
    micBtnActive: {
      backgroundColor: theme.danger,
      borderColor: 'rgba(255,255,255,0.35)',
    },
    micLabel: {
      color: 'rgba(255,255,255,0.72)',
      fontSize: moderateScale(13),
      marginTop: verticalScale(10),
      marginBottom: verticalScale(10),
    },
    hint: {
      color: 'rgba(255,255,255,0.48)',
      fontSize: moderateScale(12),
      textAlign: 'center',
      paddingHorizontal: scale(8),
    },
    transcriptBox: {
      width: '100%',
      backgroundColor: 'rgba(255,255,255,0.1)',
      borderRadius: moderateScale(14),
      paddingVertical: verticalScale(10),
      paddingHorizontal: scale(14),
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.14)',
    },
    transcriptLabel: {
      color: theme.cta,
      fontSize: moderateScale(11),
      fontWeight: '700',
      marginBottom: verticalScale(4),
    },
    transcriptText: {
      color: '#FFFFFF',
      fontSize: moderateScale(14),
      lineHeight: moderateScale(20),
    },
    bottomBlock: {
      width: '100%',
      alignItems: 'center',
    },
    primaryBtn: {
      width: '100%',
      height: verticalScale(48),
      borderRadius: moderateScale(24),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnDisabled: {
      opacity: 0.4,
    },
    primaryBtnText: {
      color: theme.ctaText,
      fontSize: moderateScale(15),
      fontWeight: '800',
    },
    secondaryBtn: {
      marginTop: verticalScale(12),
      paddingVertical: verticalScale(4),
    },
    secondaryBtnText: {
      color: 'rgba(255,255,255,0.88)',
      fontSize: moderateScale(14),
      fontWeight: '600',
    },
    toast: {
      position: 'absolute',
      bottom: verticalScale(28),
      alignSelf: 'center',
      backgroundColor: theme.mode === 'dark' ? '#262626' : '#111827',
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(10),
      borderRadius: moderateScale(12),
    },
    toastText: {
      color: '#FFFFFF',
      fontSize: moderateScale(12),
      fontWeight: '600',
    },
  });
}
