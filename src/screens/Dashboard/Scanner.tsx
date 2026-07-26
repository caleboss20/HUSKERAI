import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { useApp } from '../../context/AppContext';
import { navigationRef } from '../../navigation/MainStackNavigator';
import type { AppTheme } from '../../theme/colors';
import { useTheme } from '../../theme/useTheme';
import { HuskScanOverlay } from '../../components/HuskScanOverlay';

type Grade = 'A' | 'B' | 'C';

type LocalScanResult = {
  grade: Grade;
  moisture: number; // percentage
  confidence: number; // percentage
  estimatedWeightKg: number;
  estimatedBags: number;
  recommendedUse: string;
  note: string;
  imageUri?: string | null;
};

const GRADE_COPY: Record<Grade, { label: string; color: string }> = {
  A: { label: 'Grade A — Fresh, high quality', color: '#4CAF50' },
  B: { label: 'Grade B — Moderately dried', color: '#FFC107' },
  C: { label: 'Grade C — Degraded, compost only', color: '#F44336' },
};

// Mock result generator — swap for real model output later
function getMockResult(): LocalScanResult {
  const options: LocalScanResult[] = [
    {
      grade: 'A',
      moisture: 18,
      confidence: 94,
      estimatedWeightKg: 45,
      estimatedBags: 1,
      recommendedUse: 'Poultry feed (up to 10% inclusion)',
      note: 'Good condition. ~1 sac from scanned volume. Safe for feed manufacturers.',
    },
    {
      grade: 'B',
      moisture: 34,
      confidence: 87,
      estimatedWeightKg: 90,
      estimatedBags: 2,
      recommendedUse: 'Pig feed (up to 20% inclusion)',
      note: 'Recommend fermentation before sale. Volume ≈ 2 sacs.',
    },
    {
      grade: 'C',
      moisture: 52,
      confidence: 78,
      estimatedWeightKg: 45,
      estimatedBags: 1,
      recommendedUse: 'Compost only',
      note: 'Too degraded for feed. Volume ≈ 1 sac — best for biochar/compost.',
    },
  ];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Cocoa Husk Scan Screen
 * Live camera viewfinder with corner-bracket framing guide.
 * Auto-detects + auto-captures after a brief "settle" delay,
 * and also allows a manual capture tap. Both trigger the same
 * beep + haptic + result flow.
 */
export function HuskScanScreen({ onBack }: { onBack: () => void }) {
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { setScanResult } = useApp();
  const [permission, requestPermission] = useCameraPermissions();
  const [isScanning, setIsScanning] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<LocalScanResult | null>(null);
  const cameraRef = useRef<CameraView>(null);
  const autoCaptureTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-capture: once the camera is live and nothing has been
  // captured yet, wait a short "settle" period (simulating the AI
  // confirming a husk is steadily in frame) then auto-trigger.
  useEffect(() => {
    if (isScanning && !isAnalyzing && !result) {
      autoCaptureTimer.current = setTimeout(() => {
        handleCapture();
      }, 2200);
    }
    return () => {
      if (autoCaptureTimer.current) clearTimeout(autoCaptureTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isScanning, isAnalyzing, result]);

  const playBeep = async () => {
    // Beep asset not shipped yet — haptic feedback only
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleCapture = async () => {
    if (isAnalyzing || result) return;
    if (autoCaptureTimer.current) clearTimeout(autoCaptureTimer.current);

    setIsScanning(false);
    setIsAnalyzing(true);
    await playBeep();

    let imageUri: string | null = null;
    try {
      const photo = await cameraRef.current?.takePictureAsync({
        quality: 0.55,
        base64: true,
        skipProcessing: true,
      });
      if (photo?.base64) {
        imageUri = `data:image/jpeg;base64,${photo.base64}`;
      } else if (photo?.uri) {
        imageUri = photo.uri;
      }
    } catch {
      // continue without photo
    }

    // Simulate model inference delay
    setTimeout(() => {
      setResult({ ...getMockResult(), imageUri });
      setIsAnalyzing(false);
    }, 1400);
  };

  const handleScanAgain = () => {
    setResult(null);
    setIsScanning(true);
  };

  const handleContinue = () => {
    if (!result) return;
    setScanResult({
      grade: result.grade,
      confidence: result.confidence,
      imageUri: result.imageUri ?? null,
      moisture: result.moisture,
      estimatedWeightKg: result.estimatedWeightKg,
      estimatedBags: result.estimatedBags,
      useCases:
        result.grade === 'C'
          ? ['other']
          : result.recommendedUse.toLowerCase().includes('biochar')
            ? ['biochar']
            : ['feed'],
    });
    if (navigationRef.isReady()) {
      navigationRef.navigate('ScanMatches');
    }
  };

  if (!permission) {
    return <View style={styles.root} />;
  }

  if (!permission.granted) {
    return (
      <View style={[styles.root, styles.permissionWrap]}>
        <Ionicons name="camera-outline" size={moderateScale(48)} color={theme.cta} />
        <Text style={styles.permissionTitle}>Camera access needed</Text>
        <Text style={styles.permissionBody}>
          We need your camera to scan and grade cocoa husks.
        </Text>
        <Pressable style={styles.permissionBtn} onPress={requestPermission}>
          <Text style={styles.permissionBtnText}>Allow Camera</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFillObject}
        facing="back"
      />

      {/* Top bar */}
      <View style={styles.topBar}>
        <Pressable style={styles.iconBtn} onPress={onBack} accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.topBarTitle}>Scan husk</Text>
        <View style={styles.iconBtn} />
      </View>

      {/* Framing guide + green plant-style scan beam */}
      {(isScanning || isAnalyzing) && (
        <View style={styles.frameWrap} pointerEvents="none">
          <HuskScanOverlay width={FRAME_WIDTH} height={FRAME_HEIGHT} active />
          {isScanning ? (
            <Text style={styles.frameHint}>Place husk inside the frame</Text>
          ) : (
            <Text style={styles.frameHint}>Analyzing husk…</Text>
          )}
        </View>
      )}

      {/* Manual capture button — only while actively scanning */}
      {isScanning && !isAnalyzing && (
        <View style={styles.captureWrap}>
          <Pressable
            style={styles.captureBtn}
            onPress={handleCapture}
            accessibilityLabel="Capture now"
          >
            <View style={styles.captureBtnInner} />
          </Pressable>
        </View>
      )}

      {/* Results bottom sheet */}
      {result && (
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />

          <View style={styles.sheetHeaderRow}>
            <View
              style={[
                styles.gradeBadge,
                { backgroundColor: GRADE_COPY[result.grade].color },
              ]}
            >
              <Text style={styles.gradeBadgeText}>{result.grade}</Text>
            </View>
            <View style={styles.sheetHeaderCopy}>
              <Text style={styles.sheetTitle}>{GRADE_COPY[result.grade].label}</Text>
              <Text style={styles.sheetSubtitle}>{result.note}</Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Ionicons name="water-outline" size={moderateScale(20)} color={theme.accent} />
              <Text style={styles.statValue}>{result.moisture}%</Text>
              <Text style={styles.statLabel}>Moisture</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="scale-outline" size={moderateScale(20)} color={theme.accent} />
              <Text style={styles.statValue}>{result.estimatedWeightKg} kg</Text>
              <Text style={styles.statLabel}>Est. weight</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="cube-outline" size={moderateScale(20)} color={theme.accent} />
              <Text style={styles.statValue}>{result.estimatedBags}</Text>
              <Text style={styles.statLabel}>Est. sacs</Text>
            </View>
          </View>

          <View style={[styles.statsRow, { marginTop: verticalScale(8) }]}>
            <View style={[styles.statCard, { flex: 1 }]}>
              <Ionicons name="checkmark-circle-outline" size={moderateScale(20)} color={theme.accent} />
              <Text style={styles.statValue}>{result.confidence}%</Text>
              <Text style={styles.statLabel}>Confidence</Text>
            </View>
          </View>

          <View style={styles.useCard}>
            <Ionicons name="nutrition-outline" size={moderateScale(20)} color={theme.text} />
            <Text style={styles.useText}>{result.recommendedUse}</Text>
          </View>

          <View style={styles.sheetActions}>
            <Pressable style={styles.secondaryBtn} onPress={handleScanAgain}>
              <Text style={styles.secondaryBtnText}>Scan again</Text>
            </Pressable>
            <Pressable style={styles.primaryBtn} onPress={handleContinue}>
              <Text style={styles.primaryBtnText}>See buyers</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const FRAME_WIDTH = scale(340);
const FRAME_HEIGHT = verticalScale(420);

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: '#000000',
    },
    permissionWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: scale(32),
      gap: verticalScale(10),
    },
    permissionTitle: {
      fontSize: moderateScale(18),
      fontWeight: '700',
      color: '#FFFFFF',
      marginTop: verticalScale(8),
    },
    permissionBody: {
      fontSize: moderateScale(13),
      color: 'rgba(255,255,255,0.7)',
      textAlign: 'center',
      lineHeight: moderateScale(19),
    },
    permissionBtn: {
      marginTop: verticalScale(16),
      backgroundColor: theme.cta,
      borderRadius: moderateScale(999),
      paddingVertical: verticalScale(12),
      paddingHorizontal: scale(28),
    },
    permissionBtnText: {
      color: theme.ctaText,
      fontWeight: '700',
      fontSize: moderateScale(14),
    },
    topBar: {
      position: 'absolute',
      top: verticalScale(52),
      left: 0,
      right: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: scale(20),
      zIndex: 10,
    },
    iconBtn: {
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(40),
      backgroundColor: 'rgba(0,0,0,0.35)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    topBarTitle: {
      color: '#FFFFFF',
      fontSize: moderateScale(16),
      fontWeight: '700',
    },
    frameWrap: {
      ...StyleSheet.absoluteFillObject,
      alignItems: 'center',
      justifyContent: 'center',
      paddingBottom: verticalScale(130),
    },
    frameHint: {
      marginTop: verticalScale(14),
      marginBottom: verticalScale(8),
      color: '#FFFFFF',
      fontSize: moderateScale(14),
      fontWeight: '600',
      backgroundColor: 'rgba(0,0,0,0.4)',
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(6),
      borderRadius: moderateScale(999),
    },
    captureWrap: {
      position: 'absolute',
      bottom: verticalScale(36),
      left: 0,
      right: 0,
      alignItems: 'center',
      zIndex: 5,
    },
    captureBtn: {
      width: moderateScale(74),
      height: moderateScale(74),
      borderRadius: moderateScale(37),
      borderWidth: 4,
      borderColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    captureBtnInner: {
      width: moderateScale(58),
      height: moderateScale(58),
      borderRadius: moderateScale(29),
      backgroundColor: theme.cta,
    },
    sheet: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: theme.bgElevated,
      borderTopLeftRadius: moderateScale(28),
      borderTopRightRadius: moderateScale(28),
      paddingTop: verticalScale(10),
      paddingHorizontal: scale(20),
      paddingBottom: verticalScale(32),
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    sheetHandle: {
      width: scale(40),
      height: verticalScale(4),
      borderRadius: verticalScale(2),
      backgroundColor: theme.border,
      alignSelf: 'center',
      marginBottom: verticalScale(16),
    },
    sheetHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(12),
      marginBottom: verticalScale(16),
    },
    gradeBadge: {
      width: moderateScale(52),
      height: moderateScale(52),
      borderRadius: moderateScale(16),
      alignItems: 'center',
      justifyContent: 'center',
    },
    gradeBadgeText: {
      color: '#FFFFFF',
      fontSize: moderateScale(24),
      fontWeight: '800',
    },
    sheetHeaderCopy: {
      flex: 1,
    },
    sheetTitle: {
      fontSize: moderateScale(15),
      fontWeight: '700',
      color: theme.text,
    },
    sheetSubtitle: {
      marginTop: verticalScale(2),
      fontSize: moderateScale(12),
      color: theme.textSecondary,
      lineHeight: moderateScale(17),
    },
    statsRow: {
      flexDirection: 'row',
      gap: scale(12),
      marginBottom: verticalScale(14),
    },
    statCard: {
      flex: 1,
      alignItems: 'center',
      backgroundColor: theme.bgMuted,
      borderRadius: moderateScale(16),
      paddingVertical: verticalScale(14),
      gap: verticalScale(4),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    statValue: {
      fontSize: moderateScale(18),
      fontWeight: '800',
      color: theme.text,
    },
    statLabel: {
      fontSize: moderateScale(11),
      color: theme.textSecondary,
    },
    useCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(10),
      backgroundColor: theme.bgMuted,
      borderRadius: moderateScale(16),
      paddingVertical: verticalScale(14),
      paddingHorizontal: scale(14),
      marginBottom: verticalScale(20),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    useText: {
      flex: 1,
      fontSize: moderateScale(13),
      fontWeight: '600',
      color: theme.text,
    },
    sheetActions: {
      flexDirection: 'row',
      gap: scale(12),
    },
    secondaryBtn: {
      flex: 1,
      borderRadius: moderateScale(999),
      borderWidth: 2,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: verticalScale(14),
      backgroundColor: theme.bgMuted,
    },
    secondaryBtnText: {
      color: theme.text,
      fontWeight: '700',
      fontSize: moderateScale(14),
    },
    primaryBtn: {
      flex: 1,
      borderRadius: moderateScale(999),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: verticalScale(14),
    },
    primaryBtnText: {
      color: theme.ctaText,
      fontWeight: '700',
      fontSize: moderateScale(14),
    },
  });
}