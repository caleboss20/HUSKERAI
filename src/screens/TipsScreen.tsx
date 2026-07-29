import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import type { RootStackParamList } from '../navigation/types';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';

type Props = NativeStackScreenProps<RootStackParamList, 'Tips'>;

type TipSection = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  points: string[];
};

const SECTIONS: TipSection[] = [
  {
    id: 'harvest',
    icon: 'cut-outline',
    title: 'After you break the pod',
    points: [
      'Separate husks from beans the same day — husks left sitting on wet beans pick up mould that drags grade down fast.',
      'Keep husks off bare soil. Pile them on a raised mat or tarp so they don\'t reabsorb ground moisture.',
      'Don\'t mix husks from different harvest days in one pile — a fresher pile scans more consistently than a mixed one.',
    ],
  },
  {
    id: 'dry',
    icon: 'sunny-outline',
    title: 'Drying for a higher grade',
    points: [
      'Spread husks in a single layer, not a heap — a heap dries unevenly and the core stays damp, which reads as a lower grade.',
      'Turn the pile at least once a day in full sun. Under cloud cover, expect drying to take noticeably longer.',
      'Grade A husks are the freshest, high-moisture ones used directly for feed — you\'re not drying those aggressively. Grade B/C material is what you dry down further for storage or biochar.',
      'A husk that still feels cool and heavy for its size is holding moisture — give it another day before scanning.',
    ],
  },
  {
    id: 'scan',
    icon: 'scan-outline',
    title: 'Getting a clean scan',
    points: [
      'Shoot in daylight or bright open shade — harsh direct shadow across the pile can throw off the grading model.',
      'Fill the frame with husks, not background. Get close enough that the pile is the main thing the camera sees.',
      'For a big pile, take several photos covering different sections rather than one wide shot — the app pools them into one grade breakdown and warns you if two shots overlap the same spot.',
      'The scan is what sets your listing\'s grade — there\'s no manual override, so a clear photo directly protects your asking price.',
    ],
  },
  {
    id: 'store',
    icon: 'cube-outline',
    title: 'Storage before sale',
    points: [
      'Store in breathable sacks, not sealed plastic — trapped moisture restarts mould growth even in already-dried husks.',
      'Keep sacks up off the floor on pallets or planks, away from walls where damp collects.',
      'A husk\'s grade can drift over just a few days in storage. If a listing sits unsold for a while, rescan before a buyer commits — the app will prompt you once the grade verification goes stale.',
    ],
  },
  {
    id: 'sell',
    icon: 'pricetag-outline',
    title: 'Selling smarter',
    points: [
      'Grade A fresh husks fetch the best feed price — mills pay a premium for quality they don\'t have to sort themselves.',
      'Bigger, consistent-grade lots are easier to sell than small mixed batches — pooling a few days\' harvest into one listing can be worth the wait.',
      'The AI price is a suggested starting point from your scan\'s grade and weight, not a fixed price — you can still set your own asking price before publishing.',
      'Bags and weight are easy for a buyer to verify on pickup, so don\'t worry about being exact — grade is the one thing that\'s scanner-verified and worth getting right.',
    ],
  },
];

export function TipsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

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
        <Text style={styles.headerTitle}>Husk handling tips</Text>
        <View style={styles.backBtnPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + verticalScale(28) }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.intro}>
          Practical steps for getting the best grade and price out of your cocoa pod husks —
          from the moment you break the pod to the day you sell.
        </Text>

        {SECTIONS.map((section) => (
          <View key={section.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardIcon}>
                <Ionicons name={section.icon} size={18} color={theme.accent} />
              </View>
              <Text style={styles.cardTitle}>{section.title}</Text>
            </View>
            {section.points.map((point, index) => (
              <View key={index} style={styles.pointRow}>
                <View style={styles.pointDot} />
                <Text style={styles.pointText}>{point}</Text>
              </View>
            ))}
          </View>
        ))}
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
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
      backgroundColor: theme.bgElevated,
    },
    backBtn: {
      width: moderateScale(40),
      height: moderateScale(40),
      alignItems: 'center',
      justifyContent: 'center',
    },
    backBtnPlaceholder: { width: moderateScale(40) },
    headerTitle: {
      color: theme.text,
      fontSize: moderateScale(17),
      fontWeight: '800',
    },
    content: {
      paddingHorizontal: scale(20),
      paddingTop: verticalScale(16),
    },
    intro: {
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      lineHeight: moderateScale(19),
      marginBottom: verticalScale(18),
    },
    card: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      borderRadius: moderateScale(16),
      backgroundColor: theme.bgElevated,
      padding: scale(14),
      marginBottom: verticalScale(14),
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(10),
      marginBottom: verticalScale(10),
    },
    cardIcon: {
      width: moderateScale(34),
      height: moderateScale(34),
      borderRadius: moderateScale(17),
      backgroundColor: theme.mode === 'dark' ? '#121A0E' : '#F3F8EF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardTitle: {
      flex: 1,
      color: theme.text,
      fontSize: moderateScale(15),
      fontWeight: '800',
    },
    pointRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: scale(8),
      marginTop: verticalScale(6),
    },
    pointDot: {
      width: moderateScale(5),
      height: moderateScale(5),
      borderRadius: moderateScale(3),
      backgroundColor: theme.accent,
      marginTop: verticalScale(7),
    },
    pointText: {
      flex: 1,
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      lineHeight: moderateScale(19),
    },
  });
}
