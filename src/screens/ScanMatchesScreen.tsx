import { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { useApp } from '../context/AppContext';
import { getBuyersForGrade, hydrateManufacturers } from '../data/marketplace';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ScanMatches'>;

const GRADE_HINT: Record<'A' | 'B' | 'C', string> = {
  A: 'Fresh Grade A husks — feed mills pay more for these.',
  B: 'Grade B husks — good for many feed buyers.',
  C: 'Lower grade — best matched to compost / biochar plants.',
};

export function ScanMatchesScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { scanResult } = useApp();
  const [tick, setTick] = useState(0);

  const grade = scanResult.grade === 'A' || scanResult.grade === 'B' || scanResult.grade === 'C'
    ? scanResult.grade
    : 'B';

  // This screen can be reached straight from scanning, bypassing the Marketplace tab entirely,
  // so the manufacturer-offers cache may not be populated yet - hydrate it here too.
  useEffect(() => {
    void hydrateManufacturers().then(() => setTick((t) => t + 1));
  }, []);

  const buyers = useMemo(
    () => getBuyersForGrade(grade),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [grade, tick],
  );

  return (
    <View style={styles.root}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={[styles.header, { paddingTop: insets.top + verticalScale(8) }]}>
        <Pressable
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Buyers for your husks</Text>
        <View style={styles.backBtnPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.list,
          { paddingBottom: insets.bottom + verticalScale(28) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.gradeCard}>
          <View style={styles.gradeBadge}>
            <Text style={styles.gradeBadgeText}>{grade}</Text>
          </View>
          <View style={styles.gradeCopy}>
            <Text style={styles.gradeTitle}>Grade {grade} scan</Text>
            <Text style={styles.gradeSub}>{GRADE_HINT[grade]}</Text>
            {scanResult.confidence != null ? (
              <Text style={styles.gradeMeta}>
                {Math.round(scanResult.confidence)}% confidence
              </Text>
            ) : null}
          </View>
        </View>

        <Pressable
          style={styles.listScanCta}
          onPress={() => navigation.navigate('CreateListing', { fromScan: true })}
          accessibilityRole="button"
          accessibilityLabel="List this scan"
        >
          <View style={styles.listScanCopy}>
            <Text style={styles.listScanTitle}>List this scan</Text>
            <Text style={styles.listScanSub}>
              Use this grade and photo for a new husk listing
            </Text>
          </View>
          <Text style={styles.listScanAction}>Continue</Text>
        </Pressable>

        <Text style={styles.sectionLabel}>
          Manufacturers willing to buy · {buyers.length}
        </Text>

        {buyers.map((buyer) => (
          <View key={buyer.id} style={styles.card}>
            <Pressable
              onPress={() => navigation.navigate('BuyerDetail', { buyerId: buyer.id })}
            >
              <View style={styles.imageWrap}>
                <Image
                  source={buyer.image}
                  style={styles.heroImage}
                  resizeMode="cover"
                />
                <View style={styles.ratingBadge}>
                  <Ionicons name="star" size={moderateScale(12)} color="#F5B301" />
                  <Text style={styles.ratingText}>{buyer.rating.toFixed(1)}</Text>
                </View>
                <View style={styles.locOverlay}>
                  <Ionicons name="location" size={moderateScale(12)} color="#FFFFFF" />
                  <Text style={styles.locText} numberOfLines={1}>
                    {buyer.name}, {buyer.location}
                  </Text>
                  {buyer.verified ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={moderateScale(14)}
                      color={theme.cta}
                    />
                  ) : null}
                </View>
              </View>
            </Pressable>

            <View style={styles.cardBody}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {buyer.title}
              </Text>
              <View style={styles.priceRow}>
                <Text style={styles.marketRate}>{buyer.marketRate}</Text>
                <Text style={styles.offerPrice}>{buyer.offer}</Text>
                <Text style={styles.unitText}>({buyer.unit})</Text>
              </View>
              <Text style={styles.about} numberOfLines={2}>
                {buyer.about}
              </Text>

              <View style={styles.actionsRow}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() =>
                    navigation.navigate('CompanyChat', { buyerId: buyer.id })
                  }
                  accessibilityLabel={`Message ${buyer.name}`}
                >
                  <Text style={styles.secondaryBtnText}>Message</Text>
                </Pressable>
                <Pressable
                  style={styles.primaryBtn}
                  onPress={() =>
                    navigation.navigate('ConfirmSale', { buyerId: buyer.id })
                  }
                  accessibilityLabel={`Sell to ${buyer.name}`}
                >
                  <Text style={styles.primaryBtnText}>Sell now</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ))}

        {buyers.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No matches yet</Text>
            <Text style={styles.emptySub}>
              Open Market to browse all manufacturers.
            </Text>
            <Pressable
              style={styles.emptyCta}
              onPress={() => navigation.navigate('Main')}
            >
              <Text style={styles.emptyCtaText}>Open market</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: scale(16),
      paddingBottom: verticalScale(8),
    },
    backBtn: {
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(20),
      backgroundColor: theme.bgMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    backBtnPlaceholder: { width: moderateScale(40) },
    headerTitle: {
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '800',
    },
    list: {
      paddingHorizontal: scale(16),
      gap: verticalScale(14),
    },
    gradeCard: {
      flexDirection: 'row',
      gap: scale(12),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(16),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      padding: scale(14),
    },
    gradeBadge: {
      width: moderateScale(48),
      height: moderateScale(48),
      borderRadius: moderateScale(14),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    gradeBadgeText: {
      color: theme.ctaText,
      fontSize: moderateScale(22),
      fontWeight: '800',
    },
    gradeCopy: { flex: 1 },
    gradeTitle: {
      color: theme.text,
      fontSize: moderateScale(15),
      fontWeight: '800',
    },
    gradeSub: {
      marginTop: 2,
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      lineHeight: moderateScale(17),
    },
    gradeMeta: {
      marginTop: verticalScale(4),
      color: theme.textMuted,
      fontSize: moderateScale(11),
      fontWeight: '600',
    },
    listScanCta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(12),
      paddingVertical: verticalScale(4),
      marginBottom: verticalScale(4),
    },
    listScanCopy: {
      flex: 1,
    },
    listScanTitle: {
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '800',
      letterSpacing: -0.2,
    },
    listScanSub: {
      marginTop: 3,
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      lineHeight: moderateScale(18),
    },
    listScanAction: {
      color: theme.accent,
      fontSize: moderateScale(13),
      fontWeight: '700',
    },
    sectionLabel: {
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.3,
    },
    card: {
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(22),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      overflow: 'hidden',
    },
    imageWrap: {
      height: verticalScale(148),
      backgroundColor: theme.inputBg,
    },
    heroImage: { width: '100%', height: '100%' },
    ratingBadge: {
      position: 'absolute',
      top: verticalScale(12),
      right: scale(12),
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(4),
      backgroundColor:
        theme.mode === 'dark' ? 'rgba(26,26,26,0.95)' : 'rgba(255,255,255,0.95)',
      borderRadius: moderateScale(999),
      paddingHorizontal: scale(8),
      paddingVertical: verticalScale(4),
    },
    ratingText: {
      color: theme.text,
      fontSize: moderateScale(12),
      fontWeight: '700',
    },
    locOverlay: {
      position: 'absolute',
      left: scale(12),
      right: scale(12),
      bottom: verticalScale(12),
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(6),
      backgroundColor: 'rgba(0,0,0,0.45)',
      borderRadius: moderateScale(999),
      paddingHorizontal: scale(10),
      paddingVertical: verticalScale(6),
    },
    locText: {
      flex: 1,
      color: '#FFFFFF',
      fontSize: moderateScale(11),
      fontWeight: '600',
    },
    cardBody: {
      paddingHorizontal: scale(14),
      paddingTop: verticalScale(12),
      paddingBottom: verticalScale(14),
    },
    cardTitle: {
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '800',
      marginBottom: verticalScale(6),
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: scale(8),
      marginBottom: verticalScale(8),
    },
    marketRate: {
      color: theme.textMuted,
      fontSize: moderateScale(13),
      fontWeight: '500',
      textDecorationLine: 'line-through',
    },
    offerPrice: {
      color: theme.cta,
      fontSize: moderateScale(18),
      fontWeight: '800',
    },
    unitText: {
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      fontWeight: '500',
    },
    about: {
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      lineHeight: moderateScale(17),
      marginBottom: verticalScale(12),
    },
    actionsRow: {
      flexDirection: 'row',
      gap: scale(10),
    },
    secondaryBtn: {
      flex: 1,
      height: verticalScale(44),
      borderRadius: moderateScale(12),
      borderWidth: 1.5,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.bgElevated,
    },
    secondaryBtnText: {
      color: theme.text,
      fontSize: moderateScale(14),
      fontWeight: '700',
    },
    primaryBtn: {
      flex: 1,
      height: verticalScale(44),
      borderRadius: moderateScale(12),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnText: {
      color: theme.ctaText,
      fontSize: moderateScale(14),
      fontWeight: '800',
    },
    empty: {
      paddingVertical: verticalScale(40),
      alignItems: 'center',
    },
    emptyTitle: {
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '800',
    },
    emptySub: {
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      marginTop: verticalScale(6),
      textAlign: 'center',
    },
    emptyCta: {
      marginTop: verticalScale(14),
      backgroundColor: theme.cta,
      paddingHorizontal: scale(16),
      paddingVertical: verticalScale(10),
      borderRadius: moderateScale(12),
    },
    emptyCtaText: {
      color: theme.ctaText,
      fontWeight: '800',
      fontSize: moderateScale(13),
    },
  });
}
