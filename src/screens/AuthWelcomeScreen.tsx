import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  ImageBackground,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import {
  getScannerSize,
  LiveScannerFrame,
} from '../components/LiveScannerFrame';
import { useApp } from '../context/AppContext';
import { authLayout } from '../theme/authLayout';
import { colors } from '../theme/colors';

const SCAN_MS = 2000;
const RESULT_HOLD_MS = 3200;
const { height: SCREEN_H } = Dimensions.get('window');

const DEMO_RESULTS = [
  {
    grade: 'Grade A',
    confidence: 94,
    use: 'Best for biochar',
    tips: [
      { label: 'Grade', value: 'A' },
      { label: 'Score', value: '94%' },
      { label: 'Use', value: 'Biochar' },
      { label: 'Moisture', value: '12%' },
    ],
  },
  {
    grade: 'Grade B',
    confidence: 81,
    use: 'Good for animal feed',
    tips: [
      { label: 'Grade', value: 'B' },
      { label: 'Score', value: '81%' },
      { label: 'Use', value: 'Feed' },
      { label: 'Moisture', value: '18%' },
    ],
  },
  {
    grade: 'Grade C',
    confidence: 73,
    use: 'Use for compost',
    tips: [
      { label: 'Grade', value: 'C' },
      { label: 'Score', value: '73%' },
      { label: 'Use', value: 'Compost' },
      { label: 'Fiber', value: 'High' },
    ],
  },
];

function GlassCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}) {
  if (Platform.OS === 'web') {
    return <View style={[styles.glassFallback, style]}>{children}</View>;
  }

  return (
    <BlurView intensity={55} tint="dark" style={[styles.glass, style]}>
      <View style={styles.glassInner}>{children}</View>
    </BlurView>
  );
}

export function AuthWelcomeScreen() {
  const { goToLogin, goToRegister, goToOnboarding } = useApp();
  const [phase, setPhase] = useState<'scanning' | 'result'>('scanning');
  const [resultIndex, setResultIndex] = useState(0);
  const tooltipY = useRef(new Animated.Value(90)).current;
  const tooltipOpacity = useRef(new Animated.Value(0)).current;
  const tipOpacity = useRef(new Animated.Value(0)).current;

  const scannerSize = useMemo(() => getScannerSize(), []);
  const result = DEMO_RESULTS[resultIndex];

  const showTooltip = () => {
    setPhase('result');
    tooltipY.setValue(90);
    tooltipOpacity.setValue(0);
    tipOpacity.setValue(0);

    Animated.parallel([
      Animated.timing(tooltipY, {
        toValue: 0,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(tooltipOpacity, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.timing(tipOpacity, {
        toValue: 1,
        duration: 450,
        delay: 120,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const hideTooltipAndRescan = () => {
    Animated.parallel([
      Animated.timing(tooltipOpacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(tipOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(tooltipY, {
        toValue: 70,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setResultIndex((prev) => (prev + 1) % DEMO_RESULTS.length);
      setPhase('scanning');
    });
  };

  useEffect(() => {
    if (phase !== 'scanning') return;
    const scanTimer = setTimeout(showTooltip, SCAN_MS);
    return () => clearTimeout(scanTimer);
  }, [phase, resultIndex]);

  useEffect(() => {
    if (phase !== 'result') return;
    const holdTimer = setTimeout(hideTooltipAndRescan, RESULT_HOLD_MS);
    return () => clearTimeout(holdTimer);
  }, [phase, resultIndex]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ImageBackground
        source={require('../../assets/images/auth-cocoa-pods.png')}
        style={styles.background}
        resizeMode="cover"
      >
        <LinearGradient
          colors={[
            'rgba(31,51,7,0.55)',
            'rgba(31,51,7,0.25)',
            'rgba(31,51,7,0.92)',
          ]}
          locations={[0, 0.42, 1]}
          style={styles.gradient}
        >
          <View style={styles.topBar}>
            <Pressable
              style={styles.iconBtn}
              onPress={goToOnboarding}
              accessibilityRole="button"
              accessibilityLabel="Back to onboarding"
            >
              <Ionicons
                name="chevron-back"
                size={moderateScale(20)}
                color={colors.white}
              />
            </Pressable>
            <Text style={styles.liveBadge}>
              {phase === 'scanning' ? 'LIVE DEMO' : 'GRADE FOUND'}
            </Text>
            <View style={styles.iconBtn}>
              <Ionicons
                name="scan-outline"
                size={moderateScale(18)}
                color={colors.white}
              />
            </View>
          </View>

          <Text style={styles.headline}>
            Point your phone at a husk pile — AI reads the grade for you
          </Text>
          <Text style={styles.subnote}>
            This is a demo of the scan frame. Aim inside the glass box.
          </Text>

          <GlassCard style={styles.scanCard}>
            <Text style={styles.aimHint}>
              {phase === 'scanning'
                ? 'Hold steady on the cocoa husks'
                : 'Scan complete — see your grade below'}
            </Text>

            <View style={styles.scannerWrap}>
              <LiveScannerFrame
                size={scannerSize * 0.82}
                scanning={phase === 'scanning'}
              />

              <Animated.View
                pointerEvents="none"
                style={[styles.tipsLayer, { opacity: tipOpacity }]}
              >
                {result.tips.map((tip, index) => (
                  <View
                    key={tip.label}
                    style={[
                      styles.tip,
                      index === 0 && styles.tipTL,
                      index === 1 && styles.tipTR,
                      index === 2 && styles.tipBL,
                      index === 3 && styles.tipBR,
                    ]}
                  >
                    <Text style={styles.tipLabel}>{tip.label}</Text>
                    <Text style={styles.tipValue}>{tip.value}</Text>
                  </View>
                ))}
              </Animated.View>
            </View>

            <Text style={styles.scanningLabel}>
              {phase === 'scanning'
                ? 'Scanning husks… keep the pile inside the corners'
                : `${result.grade} ready · ${result.confidence}% match`}
            </Text>
          </GlassCard>

          <Animated.View
            style={[
              styles.resultCard,
              {
                opacity: tooltipOpacity,
                transform: [{ translateY: tooltipY }],
              },
            ]}
          >
            <Image
              source={require('../../assets/images/auth-cocoa-pods.png')}
              style={styles.thumb}
            />
            <View style={styles.resultCopy}>
              <Text style={styles.resultTitle}>{result.grade}</Text>
              <Text style={styles.resultMeta}>
                {result.confidence}% · {result.use}
              </Text>
            </View>
            <Pressable style={styles.addBtn} onPress={goToRegister}>
              <Ionicons
                name="arrow-forward"
                size={moderateScale(18)}
                color={colors.white}
              />
            </Pressable>
          </Animated.View>

          <View style={styles.actions}>
            <Pressable
              style={({ pressed }) => [
                styles.signInBtn,
                pressed && styles.pressed,
              ]}
              onPress={goToLogin}
              accessibilityRole="button"
              accessibilityLabel="Sign in"
            >
              <Text style={styles.signInText}>Sign in</Text>
            </Pressable>

            <Pressable onPress={goToRegister} hitSlop={10}>
              <Text style={styles.createAccount}>Create an account</Text>
            </Pressable>
          </View>
        </LinearGradient>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.splash,
  },
  background: {
    flex: 1,
  },
  gradient: {
    flex: 1,
    paddingHorizontal: scale(20),
    paddingTop: verticalScale(46),
    paddingBottom: verticalScale(28),
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: verticalScale(12),
  },
  iconBtn: {
    width: moderateScale(authLayout.backSize),
    height: moderateScale(authLayout.backSize),
    borderRadius: moderateScale(authLayout.backSize / 2),
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveBadge: {
    color: colors.cta,
    fontSize: moderateScale(11),
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  headline: {
    color: colors.white,
    fontSize: moderateScale(20),
    fontWeight: '700',
    lineHeight: moderateScale(27),
    marginBottom: verticalScale(6),
  },
  subnote: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: moderateScale(13),
    lineHeight: moderateScale(18),
    marginBottom: verticalScale(14),
  },
  glass: {
    borderRadius: moderateScale(18),
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    marginBottom: verticalScale(12),
    minHeight: Math.min(SCREEN_H * 0.42, verticalScale(360)),
  },
  glassInner: {
    flex: 1,
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(14),
    backgroundColor: 'rgba(31,51,7,0.28)',
  },
  glassFallback: {
    borderRadius: moderateScale(18),
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    marginBottom: verticalScale(12),
    minHeight: Math.min(SCREEN_H * 0.42, verticalScale(360)),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(14),
    backgroundColor: 'rgba(31,51,7,0.55)',
  },
  aimHint: {
    color: colors.white,
    fontSize: moderateScale(13),
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: verticalScale(12),
  },
  scannerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minHeight: scale(240),
  },
  tipsLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  tip: {
    position: 'absolute',
    backgroundColor: 'rgba(20,36,10,0.88)',
    borderRadius: moderateScale(12),
    paddingHorizontal: scale(10),
    paddingVertical: verticalScale(6),
    borderWidth: 1,
    borderColor: 'rgba(183,227,59,0.5)',
    minWidth: scale(68),
  },
  tipTL: {
    top: '8%',
    left: '2%',
  },
  tipTR: {
    top: '8%',
    right: '2%',
  },
  tipBL: {
    bottom: '10%',
    left: '2%',
  },
  tipBR: {
    bottom: '10%',
    right: '2%',
  },
  tipLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: moderateScale(10),
    fontWeight: '500',
  },
  tipValue: {
    color: colors.cta,
    fontSize: moderateScale(13),
    fontWeight: '800',
    marginTop: 1,
  },
  scanningLabel: {
    marginTop: verticalScale(12),
    color: 'rgba(255,255,255,0.9)',
    fontSize: moderateScale(12),
    fontWeight: '500',
    textAlign: 'center',
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(31,51,7,0.82)',
    borderRadius: moderateScale(14),
    paddingVertical: verticalScale(10),
    paddingHorizontal: scale(12),
    marginBottom: verticalScale(12),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  thumb: {
    width: moderateScale(48),
    height: moderateScale(48),
    borderRadius: moderateScale(10),
  },
  resultCopy: {
    flex: 1,
    marginLeft: scale(12),
  },
  resultTitle: {
    color: colors.white,
    fontSize: moderateScale(16),
    fontWeight: '700',
  },
  resultMeta: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: moderateScale(12),
    marginTop: verticalScale(2),
  },
  addBtn: {
    width: moderateScale(36),
    height: moderateScale(36),
    borderRadius: moderateScale(8),
    backgroundColor: colors.cocoaMid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    width: '100%',
    marginTop: 'auto',
  },
  signInBtn: {
    width: '100%',
    height: verticalScale(authLayout.buttonHeight),
    borderRadius: moderateScale(authLayout.buttonRadius),
    backgroundColor: 'rgba(60,60,60,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: verticalScale(12),
  },
  signInText: {
    color: colors.white,
    fontSize: moderateScale(authLayout.buttonText),
    fontWeight: '600',
  },
  createAccount: {
    color: colors.white,
    textAlign: 'center',
    fontSize: moderateScale(14),
    fontWeight: '400',
  },
  pressed: {
    opacity: 0.88,
  },
});
