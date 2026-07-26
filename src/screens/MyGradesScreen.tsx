import { useMemo } from 'react';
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
import type { RootStackParamList } from '../navigation/types';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { ScanRecord } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'MyGrades'>;

function formatWhen(ts: number) {
  const d = new Date(ts);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function GradeCard({
  record,
  styles,
  theme,
  onSeeBuyers,
}: {
  record: ScanRecord;
  styles: ReturnType<typeof makeStyles>;
  theme: AppTheme;
  onSeeBuyers: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        {record.imageUri ? (
          <Image source={{ uri: record.imageUri }} style={styles.thumb} />
        ) : (
          <View style={[styles.thumb, styles.thumbFallback]}>
            <Text style={styles.thumbGrade}>{record.grade}</Text>
          </View>
        )}
        <View style={styles.cardCopy}>
          <Text style={styles.cardTitle}>Grade {record.grade}</Text>
          <Text style={styles.cardMeta}>{formatWhen(record.createdAt)}</Text>
          {record.confidence != null ? (
            <Text style={styles.cardConf}>
              {Math.round(record.confidence)}% confidence
            </Text>
          ) : null}
        </View>
        <View style={styles.gradePill}>
          <Text style={styles.gradePillText}>{record.grade}</Text>
        </View>
      </View>
      <Pressable style={styles.cardAction} onPress={onSeeBuyers}>
        <Text style={styles.cardActionText}>See buyers for Grade {record.grade}</Text>
        <Ionicons name="chevron-forward" size={16} color={theme.accent} />
      </Pressable>
    </View>
  );
}

export function MyGradesScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { scanHistory, setScanResult } = useApp();

  const counts = useMemo(() => {
    const c = { A: 0, B: 0, C: 0 };
    for (const s of scanHistory) {
      c[s.grade] += 1;
    }
    return c;
  }, [scanHistory]);

  const openBuyers = (record: ScanRecord) => {
    setScanResult(
      {
        id: record.id,
        grade: record.grade,
        confidence: record.confidence,
        useCases: record.useCases,
        imageUri: record.imageUri,
        moisture: record.moisture ?? null,
        estimatedWeightKg: record.estimatedWeightKg ?? null,
        estimatedBags: record.estimatedBags ?? null,
      },
      { record: false },
    );
    navigation.navigate('ScanMatches');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + verticalScale(6) }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={styles.headerTitle}>My grades</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + verticalScale(28) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {scanHistory.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No scans yet</Text>
            <Text style={styles.emptySub}>
              Grades appear here only after you scan husks. Tap Scan to record your
              first grade.
            </Text>
            <Pressable
              style={styles.emptyCta}
              onPress={() => navigation.navigate('Main', { screen: 'Scan' })}
            >
              <Text style={styles.emptyCtaText}>Scan husks</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.summary}>
              {scanHistory.length} scan{scanHistory.length === 1 ? '' : 's'} recorded
            </Text>
            <View style={styles.countRow}>
              {(['A', 'B', 'C'] as const).map((g) =>
                counts[g] > 0 ? (
                  <View key={g} style={styles.countChip}>
                    <Text style={styles.countGrade}>Grade {g}</Text>
                    <Text style={styles.countNum}>{counts[g]}</Text>
                  </View>
                ) : null,
              )}
            </View>

            {scanHistory.map((record) => (
              <GradeCard
                key={record.id}
                record={record}
                styles={styles}
                theme={theme}
                onSeeBuyers={() => openBuyers(record)}
              />
            ))}
          </>
        )}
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
      paddingHorizontal: scale(12),
      paddingBottom: verticalScale(10),
    },
    backBtn: {
      width: moderateScale(40),
      height: moderateScale(40),
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      color: theme.text,
      fontSize: moderateScale(17),
      fontWeight: '800',
    },
    scroll: { paddingHorizontal: scale(16) },
    empty: {
      paddingTop: verticalScale(48),
      alignItems: 'center',
      paddingHorizontal: scale(12),
    },
    emptyTitle: {
      color: theme.text,
      fontSize: moderateScale(18),
      fontWeight: '800',
      marginBottom: verticalScale(8),
    },
    emptySub: {
      color: theme.textSecondary,
      fontSize: moderateScale(14),
      lineHeight: moderateScale(20),
      textAlign: 'center',
      marginBottom: verticalScale(18),
    },
    emptyCta: {
      paddingHorizontal: scale(18),
      paddingVertical: verticalScale(12),
      borderRadius: moderateScale(12),
      borderWidth: 1.5,
      borderColor: theme.border,
      backgroundColor: theme.bgElevated,
    },
    emptyCtaText: {
      color: theme.accent,
      fontWeight: '800',
      fontSize: moderateScale(14),
    },
    summary: {
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      fontWeight: '600',
      marginBottom: verticalScale(10),
    },
    countRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: scale(8),
      marginBottom: verticalScale(14),
    },
    countChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(8),
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(8),
      borderRadius: moderateScale(12),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      backgroundColor: theme.bgElevated,
    },
    countGrade: {
      color: theme.text,
      fontWeight: '700',
      fontSize: moderateScale(13),
    },
    countNum: {
      color: theme.accent,
      fontWeight: '800',
      fontSize: moderateScale(13),
    },
    card: {
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(14),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      padding: scale(12),
      marginBottom: verticalScale(10),
    },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: scale(12) },
    thumb: {
      width: moderateScale(52),
      height: moderateScale(52),
      borderRadius: moderateScale(10),
      backgroundColor: theme.bgMuted,
    },
    thumbFallback: { alignItems: 'center', justifyContent: 'center' },
    thumbGrade: {
      color: theme.accent,
      fontWeight: '800',
      fontSize: moderateScale(18),
    },
    cardCopy: { flex: 1, minWidth: 0 },
    cardTitle: {
      color: theme.text,
      fontWeight: '800',
      fontSize: moderateScale(15),
    },
    cardMeta: {
      marginTop: 2,
      color: theme.textMuted,
      fontSize: moderateScale(12),
    },
    cardConf: {
      marginTop: 2,
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      fontWeight: '600',
    },
    gradePill: {
      width: moderateScale(32),
      height: moderateScale(32),
      borderRadius: moderateScale(16),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    gradePillText: {
      color: '#FFFFFF',
      fontWeight: '800',
      fontSize: moderateScale(14),
    },
    cardAction: {
      marginTop: verticalScale(10),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: verticalScale(10),
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
    },
    cardActionText: {
      color: theme.accent,
      fontWeight: '700',
      fontSize: moderateScale(13),
    },
  });
}
