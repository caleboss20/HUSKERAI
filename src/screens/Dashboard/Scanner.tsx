import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { useApp } from '../../context/AppContext';
import { navigationRef } from '../../navigation/MainStackNavigator';
import { colors } from '../../theme/colors';
import { HuskScanOverlay } from '../../components/HuskScanOverlay';
import { ApiError, scansApi, type GradeBreakdownEntry, type ScanResponse } from '../../api';

type Grade = 'A' | 'B' | 'C';

type LocalScanResult = {
  id: string;
  grade: Grade;
  moisture: number; // percentage
  confidence: number; // percentage
  estimatedWeightKg: number;
  estimatedBags: number;
  /** Real backend value estimate (ValueEstimationService) - null if the scan has no weight yet. */
  pricePerBagGhs: number | null;
  recommendedUse: string;
  note: string;
  imageUri?: string | null;
  gradeBreakdown: GradeBreakdownEntry[];
};

const GRADE_COPY: Record<Grade, { label: string; color: string }> = {
  A: { label: 'Grade A — Fresh, high quality', color: '#4CAF50' },
  B: { label: 'Grade B — Moderately dried', color: '#FFC107' },
  C: { label: 'Grade C — Degraded, compost only', color: '#F44336' },
};

function animalTypeLabel(animalType: string): string {
  return animalType
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function toLocalResult(scan: ScanResponse, imageUri: string | null): LocalScanResult {
  const topRecommendation = scan.feedGuidance.recommendations[0];
  const recommendedUse = topRecommendation
    ? `${animalTypeLabel(topRecommendation.animalType)} feed (up to ${topRecommendation.maxInclusionRatePercent}% inclusion)`
    : 'Compost only';

  return {
    id: scan.id,
    grade: scan.grade,
    moisture: Math.round(scan.moistureEstimatePercent),
    confidence: Math.round(scan.confidence * 100),
    estimatedWeightKg: Math.round(scan.freshWeightKg ?? 0),
    estimatedBags: scan.valueEstimate?.suggestedBags ?? 0,
    pricePerBagGhs: scan.valueEstimate?.pricePerBagGhs ?? null,
    recommendedUse,
    note: scan.feedGuidance.summary,
    imageUri,
    gradeBreakdown: scan.gradeBreakdown,
  };
}

/**
 * Cocoa Husk Scan Screen — manual capture only (no auto-fire timer): the farmer taps the shutter
 * for each shot. A pile that doesn't fit in one frame can be covered with several shots ("Add
 * another"); each new shot is checked against every previously-accepted one so the same section
 * of the pile can't be photographed twice and double-counted, then "Done" submits the whole batch
 * for one pooled grade breakdown.
 */
export function HuskScanScreen({ onBack }: { onBack: () => void }) {
  const { setScanResult } = useApp();
  const [permission, requestPermission] = useCameraPermissions();
  const [capturedShots, setCapturedShots] = useState<string[]>([]);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [overlapWarning, setOverlapWarning] = useState<string | null>(null);
  const [result, setResult] = useState<LocalScanResult | null>(null);
  const cameraRef = useRef<CameraView>(null);

  const playBeep = async () => {
    // Beep asset not shipped yet — haptic feedback only
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const capturePhotoUri = async (): Promise<string | null> => {
    try {
      const photo = await cameraRef.current?.takePictureAsync({
        quality: 0.55,
        base64: true,
        skipProcessing: true,
      });
      if (photo?.base64) return `data:image/jpeg;base64,${photo.base64}`;
      if (photo?.uri) return photo.uri;
      return null;
    } catch {
      return null;
    }
  };

  const handleCaptureShot = async () => {
    if (isCapturing || isAnalyzing) return;
    setIsCapturing(true);
    setOverlapWarning(null);
    await playBeep();

    const uri = await capturePhotoUri();
    if (!uri) {
      Alert.alert('Could not capture photo', 'Please try again.');
      setIsCapturing(false);
      return;
    }

    if (capturedShots.length > 0) {
      try {
        const checks = await Promise.all(
          capturedShots.map((existing) => scansApi.checkOverlap(existing, uri)),
        );
        if (checks.some((check) => check.overlapping)) {
          setOverlapWarning(
            'This looks like the same area as an earlier shot — move to a new section of the pile and try again.',
          );
          setIsCapturing(false);
          return;
        }
      } catch {
        // If the overlap check itself can't be reached, don't block the farmer over it —
        // accept the shot rather than getting them stuck mid-scan.
      }
    }

    setCapturedShots((prev) => [...prev, uri]);
    setIsCapturing(false);
  };

  /** Same overlap-checked multi-shot pipeline as live capture — an uploaded photo of a pile
   * section already covered by another shot gets the same duplicate warning. */
  const handlePickFromGallery = async () => {
    if (isCapturing || isAnalyzing) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow photo library access to upload husk photos.');
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.55,
      base64: true,
    });
    if (picked.canceled || picked.assets.length === 0) return;

    setIsCapturing(true);
    setOverlapWarning(null);

    const pickedUris = picked.assets.map((asset) =>
      asset.base64 != null ? `data:image/jpeg;base64,${asset.base64}` : asset.uri,
    );

    const accepted: string[] = [];
    let skipped = 0;
    for (const uri of pickedUris) {
      const existing = [...capturedShots, ...accepted];
      if (existing.length > 0) {
        try {
          const checks = await Promise.all(existing.map((e) => scansApi.checkOverlap(e, uri)));
          if (checks.some((check) => check.overlapping)) {
            skipped += 1;
            continue;
          }
        } catch {
          // If the overlap check itself can't be reached, don't block the farmer over it —
          // accept the photo rather than getting them stuck mid-upload.
        }
      }
      accepted.push(uri);
    }

    if (accepted.length > 0) {
      setCapturedShots((prev) => [...prev, ...accepted]);
    }
    if (skipped > 0) {
      setOverlapWarning(
        `${skipped} photo${skipped === 1 ? '' : 's'} looked like the same area as another shot and ${skipped === 1 ? 'was' : 'were'} skipped.`,
      );
    }
    setIsCapturing(false);
  };

  const handleDone = async () => {
    if (capturedShots.length === 0 || isAnalyzing) return;
    setIsAnalyzing(true);
    try {
      const scan = await scansApi.createScan(capturedShots);
      setResult(toLocalResult(scan, capturedShots[0]));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Please check your connection and try again.';
      Alert.alert('Scan failed', message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleScanAgain = () => {
    setResult(null);
    setCapturedShots([]);
    setOverlapWarning(null);
  };

  const handleContinue = () => {
    if (!result) return;
    setScanResult({
      id: result.id,
      grade: result.grade,
      confidence: result.confidence,
      imageUri: result.imageUri ?? null,
      moisture: result.moisture,
      estimatedWeightKg: result.estimatedWeightKg,
      estimatedBags: result.estimatedBags,
      pricePerBagGhs: result.pricePerBagGhs,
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
        <Ionicons name="camera-outline" size={moderateScale(48)} color={colors.cocoaDeep} />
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

  const shooting = !result;
  const hasShots = capturedShots.length > 0;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFillObject}
        facing="back"
      />

      {/* Overlay laid out as a real flex column (top bar / flexible middle / bottom controls) so
          the frame is always genuinely centered in the space left over, and the bottom controls
          can never collide with each other or the frame hint no matter how long the copy gets. */}
      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topBar}>
          <Pressable style={styles.iconBtn} onPress={onBack} accessibilityLabel="Go back">
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.topBarTitle}>Scan husk</Text>
          <View style={styles.iconBtn} />
        </View>

        {shooting && (
          <View style={styles.middleRegion} pointerEvents="none">
            <HuskScanOverlay width={FRAME_WIDTH} height={FRAME_HEIGHT} active />
            {isAnalyzing ? (
              <Text style={styles.frameHint}>Analyzing {capturedShots.length} photo{capturedShots.length === 1 ? '' : 's'}…</Text>
            ) : hasShots ? (
              <Text style={styles.frameHint}>
                {capturedShots.length} photo{capturedShots.length === 1 ? '' : 's'} captured — add more of the pile, or tap Done
              </Text>
            ) : (
              <Text style={styles.frameHint}>Place husk (or the pile) inside the frame, then tap to capture</Text>
            )}
          </View>
        )}

        {shooting && overlapWarning && (
          <View style={styles.warningBanner}>
            <Text style={styles.warningText}>{overlapWarning}</Text>
          </View>
        )}

        {/* Capture controls — always manual, never auto-fires */}
        {shooting && !isAnalyzing && (
          <View style={styles.bottomControls}>
            {hasShots && (
              <Pressable style={styles.doneBtn} onPress={handleDone} accessibilityLabel="Done, analyze photos">
                <Text style={styles.doneBtnText}>Done — analyze ({capturedShots.length})</Text>
              </Pressable>
            )}
            <View style={styles.controlsRow}>
              <Pressable
                style={styles.galleryBtn}
                onPress={handlePickFromGallery}
                disabled={isCapturing}
                accessibilityLabel="Upload photos from your device"
              >
                <Ionicons name="images-outline" size={22} color="#FFFFFF" />
              </Pressable>
              <Pressable
                style={[styles.captureBtn, isCapturing && styles.captureBtnDisabled]}
                onPress={handleCaptureShot}
                disabled={isCapturing}
                accessibilityLabel={hasShots ? 'Capture another photo' : 'Capture'}
              >
                {isCapturing ? (
                  <ActivityIndicator color={colors.cta} />
                ) : (
                  <View style={styles.captureBtnInner} />
                )}
              </Pressable>
              <View style={styles.galleryBtnSpacer} />
            </View>
            {hasShots && <Text style={styles.addAnotherHint}>Add another photo, or upload from gallery</Text>}
          </View>
        )}

        {shooting && isAnalyzing && (
          <View style={styles.bottomControls}>
            <ActivityIndicator color="#FFFFFF" size="large" />
          </View>
        )}
      </SafeAreaView>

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

          {result.gradeBreakdown.length > 1 && (
            <View style={styles.breakdownRow}>
              {result.gradeBreakdown.map((entry) => (
                <View key={entry.grade} style={styles.breakdownChip}>
                  <View
                    style={[styles.breakdownDot, { backgroundColor: GRADE_COPY[entry.grade].color }]}
                  />
                  <Text style={styles.breakdownText}>
                    {Math.round(entry.percentage)}% Grade {entry.grade}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Ionicons name="water-outline" size={moderateScale(20)} color={colors.cocoaDeep} />
              <Text style={styles.statValue}>{result.moisture}%</Text>
              <Text style={styles.statLabel}>Moisture</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="scale-outline" size={moderateScale(20)} color={colors.cocoaDeep} />
              <Text style={styles.statValue}>{result.estimatedWeightKg} kg</Text>
              <Text style={styles.statLabel}>Est. weight</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="cube-outline" size={moderateScale(20)} color={colors.cocoaDeep} />
              <Text style={styles.statValue}>{result.estimatedBags}</Text>
              <Text style={styles.statLabel}>Est. sacs</Text>
            </View>
          </View>

          <View style={[styles.statsRow, { marginTop: verticalScale(8) }]}>
            <View style={styles.statCard}>
              <Ionicons name="checkmark-circle-outline" size={moderateScale(20)} color={colors.cocoaDeep} />
              <Text style={styles.statValue}>{result.confidence}%</Text>
              <Text style={styles.statLabel}>Confidence</Text>
            </View>
            {result.pricePerBagGhs != null && (
              <View style={styles.statCard}>
                <Ionicons name="cash-outline" size={moderateScale(20)} color={colors.cocoaDeep} />
                <Text style={styles.statValue}>GHS {Math.round(result.pricePerBagGhs)}</Text>
                <Text style={styles.statLabel}>Est. price/bag</Text>
              </View>
            )}
          </View>

          <View style={styles.useCard}>
            <Ionicons name="nutrition-outline" size={moderateScale(20)} color="#111827" />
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

const styles = StyleSheet.create({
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
    color: '#111827',
    marginTop: verticalScale(8),
  },
  permissionBody: {
    fontSize: moderateScale(13),
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: moderateScale(19),
  },
  permissionBtn: {
    marginTop: verticalScale(16),
    backgroundColor: colors.cta,
    borderRadius: moderateScale(999),
    paddingVertical: verticalScale(12),
    paddingHorizontal: scale(28),
  },
  permissionBtnText: {
    color: colors.ctaText,
    fontWeight: '700',
    fontSize: moderateScale(14),
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'column',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: scale(20),
    paddingTop: verticalScale(8),
  },
  iconBtn: {
    width: moderateScale(40),
    height: moderateScale(40),
    borderRadius: moderateScale(20),
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    color: '#FFFFFF',
    fontSize: moderateScale(16),
    fontWeight: '700',
  },
  // flex: 1 between the top bar and bottom controls — the frame is genuinely centered in
  // whatever space is actually left, instead of guessing at a fixed offset.
  middleRegion: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameHint: {
    marginTop: verticalScale(14),
    color: '#FFFFFF',
    fontSize: moderateScale(14),
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(6),
    borderRadius: moderateScale(999),
    textAlign: 'center',
  },
  // A normal flex sibling, not an absolutely-positioned overlay — it pushes bottomControls
  // down instead of floating over it, so long warning copy can never collide with anything.
  warningBanner: {
    alignItems: 'center',
    paddingHorizontal: scale(24),
    paddingBottom: verticalScale(14),
  },
  warningText: {
    color: '#FFFFFF',
    fontSize: moderateScale(13),
    fontWeight: '600',
    textAlign: 'center',
    backgroundColor: 'rgba(180,35,24,0.9)',
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(10),
    borderRadius: moderateScale(14),
  },
  bottomControls: {
    alignItems: 'center',
    gap: verticalScale(10),
    paddingTop: verticalScale(4),
    paddingBottom: verticalScale(28),
  },
  doneBtn: {
    backgroundColor: colors.cta,
    borderRadius: moderateScale(999),
    paddingHorizontal: scale(20),
    paddingVertical: verticalScale(10),
  },
  doneBtnText: {
    color: colors.ctaText,
    fontWeight: '700',
    fontSize: moderateScale(14),
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(28),
  },
  galleryBtn: {
    width: moderateScale(48),
    height: moderateScale(48),
    borderRadius: moderateScale(24),
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Same width as galleryBtn so the capture button stays visually centered in the row.
  galleryBtnSpacer: {
    width: moderateScale(48),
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
  captureBtnDisabled: {
    opacity: 0.6,
  },
  captureBtnInner: {
    width: moderateScale(58),
    height: moderateScale(58),
    borderRadius: moderateScale(29),
    backgroundColor: colors.cta,
  },
  addAnotherHint: {
    color: '#FFFFFF',
    fontSize: moderateScale(12),
    fontWeight: '600',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: moderateScale(28),
    borderTopRightRadius: moderateScale(28),
    paddingTop: verticalScale(10),
    paddingHorizontal: scale(20),
    paddingBottom: verticalScale(32),
  },
  sheetHandle: {
    width: scale(40),
    height: verticalScale(4),
    borderRadius: verticalScale(2),
    backgroundColor: '#E5E7EB',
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
    color: '#111827',
  },
  sheetSubtitle: {
    marginTop: verticalScale(2),
    fontSize: moderateScale(12),
    color: '#6B7280',
    lineHeight: moderateScale(17),
  },
  breakdownRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: scale(8),
    marginBottom: verticalScale(14),
  },
  breakdownChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    backgroundColor: '#F9FAFB',
    borderRadius: moderateScale(999),
    paddingHorizontal: scale(10),
    paddingVertical: verticalScale(6),
  },
  breakdownDot: {
    width: moderateScale(8),
    height: moderateScale(8),
    borderRadius: moderateScale(4),
  },
  breakdownText: {
    fontSize: moderateScale(12),
    fontWeight: '700',
    color: '#111827',
  },
  statsRow: {
    flexDirection: 'row',
    gap: scale(12),
    marginBottom: verticalScale(14),
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: moderateScale(16),
    paddingVertical: verticalScale(14),
    gap: verticalScale(4),
  },
  statValue: {
    fontSize: moderateScale(18),
    fontWeight: '800',
    color: '#111827',
  },
  statLabel: {
    fontSize: moderateScale(11),
    color: '#6B7280',
  },
  useCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(10),
    backgroundColor: '#F9FAFB',
    borderRadius: moderateScale(16),
    paddingVertical: verticalScale(14),
    paddingHorizontal: scale(14),
    marginBottom: verticalScale(20),
  },
  useText: {
    flex: 1,
    fontSize: moderateScale(13),
    fontWeight: '600',
    color: '#111827',
  },
  sheetActions: {
    flexDirection: 'row',
    gap: scale(12),
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: moderateScale(999),
    borderWidth: 2,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(14),
  },
  secondaryBtnText: {
    color: '#111827',
    fontWeight: '700',
    fontSize: moderateScale(14),
  },
  primaryBtn: {
    flex: 1,
    borderRadius: moderateScale(999),
    backgroundColor: colors.cta,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(14),
  },
  primaryBtnText: {
    color: colors.ctaText,
    fontWeight: '700',
    fontSize: moderateScale(14),
  },
});
