import { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { PrimaryCtaButton } from '../components/PrimaryCtaButton';
import { useApp } from '../context/AppContext';
import { END_BUYER_CATEGORIES } from '../data/endBuyerCategories';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { EndBuyerCategory } from '../types';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'EndBuyerCategory'>;
type CategoryId = Exclude<EndBuyerCategory, null>;

/**
 * Text-only list of end-buyer subtypes (poultry, pig, etc.).
 */
export function EndBuyerCategoryScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { completeEndBuyerCategory, setScreen } = useApp();
  const [selected, setSelected] = useState<CategoryId>('poultry_farmer');

  const goBackToRoles = () => {
    setScreen('whoAreYou');
    if (navigation.canGoBack()) navigation.goBack();
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + verticalScale(8) }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.topBar}>
        <Pressable
          style={styles.backBtn}
          onPress={goBackToRoles}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={20} color={theme.text} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <Text style={styles.title}>What kind of buyer?</Text>
        <Text style={styles.sub}>
          Pick one so we show the products and tips you need.
        </Text>

        <View style={styles.list}>
          {END_BUYER_CATEGORIES.map((cat) => {
            const active = selected === cat.id;
            return (
              <Pressable
                key={cat.id}
                style={[styles.row, active && styles.rowActive]}
                onPress={() => setSelected(cat.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
              >
                <View style={styles.rowCopy}>
                  <Text style={[styles.rowTitle, active && styles.rowTitleActive]}>
                    {cat.title}
                  </Text>
                  <Text style={styles.rowBlurb}>{cat.blurb}</Text>
                </View>
                <View style={[styles.radio, active && styles.radioActive]} />
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + verticalScale(12) }]}>
        <PrimaryCtaButton
          label="Continue"
          onPress={() => completeEndBuyerCategory(selected)}
        />
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    topBar: {
      marginBottom: verticalScale(8),
      paddingHorizontal: scale(20),
    },
    backBtn: {
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(20),
      backgroundColor: theme.bgMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      flex: 1,
      paddingHorizontal: scale(20),
    },
    title: {
      color: theme.text,
      fontSize: moderateScale(26),
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    sub: {
      marginTop: verticalScale(6),
      marginBottom: verticalScale(18),
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      lineHeight: moderateScale(19),
    },
    list: {
      flex: 1,
      gap: verticalScale(10),
    },
    footer: {
      paddingTop: verticalScale(8),
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(12),
      borderWidth: 1.5,
      borderColor: theme.border,
      borderRadius: moderateScale(14),
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(12),
      backgroundColor: theme.bgElevated,
    },
    rowActive: {
      borderColor: theme.cta,
      backgroundColor: theme.successSoft,
    },
    rowCopy: { flex: 1 },
    rowTitle: {
      color: theme.text,
      fontSize: moderateScale(15),
      fontWeight: '800',
    },
    rowTitleActive: {
      color: theme.text,
    },
    rowBlurb: {
      marginTop: 2,
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      lineHeight: moderateScale(16),
    },
    radio: {
      width: moderateScale(18),
      height: moderateScale(18),
      borderRadius: moderateScale(9),
      borderWidth: 2,
      borderColor: theme.textMuted,
    },
    radioActive: {
      borderColor: theme.cta,
      backgroundColor: theme.cta,
    },
  });
}
