import { useMemo, useState } from 'react';
import {
  Image,
  ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { PrimaryCtaButton } from '../components/PrimaryCtaButton';
import { useApp } from '../context/AppContext';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { UserRole } from '../types';

type RoleChoice = Exclude<UserRole, null>;

type RoleCard = {
  id: RoleChoice;
  title: string;
  image?: ImageSourcePropType;
  icon?: keyof typeof Ionicons.glyphMap;
  blurb: string;
};

const ROLES: RoleCard[] = [
  {
    id: 'farmer',
    title: 'Farmer',
    image: require('../../assets/images/role-farmer.png'),
    blurb: 'I grow cocoa and sell husks',
  },
  {
    id: 'manufacturer',
    title: 'Manufacturer',
    image: require('../../assets/images/role-manufacturer.png'),
    blurb: 'I buy husks and make feed or biochar',
  },
  {
    id: 'end_buyer',
    title: 'End buyer',
    image: require('../../assets/images/role-end-buyer.png'),
    blurb: 'I buy processed feed or biochar',
  },
];

/**
 * Who are you? — Farmer / Manufacturer / End buyer
 */
export function WhoAreYouScreen() {
  const { completeWhoAreYou, logout } = useApp();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [selected, setSelected] = useState<RoleChoice>('farmer');

  const topRow = ROLES.slice(0, 2);
  const bottomRow = ROLES.slice(2);

  const renderCard = (role: RoleCard) => {
    const active = selected === role.id;
    return (
      <Pressable
        key={role.id}
        style={[styles.card, active && styles.cardActive]}
        onPress={() => setSelected(role.id)}
        accessibilityRole="radio"
        accessibilityState={{ selected: active }}
      >
        <View style={styles.imageWrap}>
          {role.image ? (
            <Image
              source={role.image}
              style={styles.cardImage}
              resizeMode="cover"
            />
          ) : null}
          {active ? <View style={styles.imageTint} /> : null}
        </View>
        <View
          style={[styles.cardLabelWrap, active && styles.cardLabelWrapActive]}
        >
          <Text style={[styles.cardLabel, active && styles.cardLabelActive]}>
            {role.title}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.topBar}>
        <Pressable
          style={styles.backBtn}
          onPress={logout}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={20} color={theme.text} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <Text style={styles.title}>Who are you?</Text>

        {/* Row 1 — Manufacturer + Farmer */}
        <View style={styles.cardsRow}>{topRow.map(renderCard)}</View>

        {/* Row 2 — End buyer */}
        <View style={[styles.cardsRow, styles.secondRow]}>
          {bottomRow.map(renderCard)}
        </View>

        <Text style={styles.hint}>
          Pick the role that matches your work. You can change this later in
          Profile.
        </Text>
      </View>

      <View style={styles.footer} />
      <PrimaryCtaButton
        label="Continue"
        onPress={() => completeWhoAreYou(selected)}
      />
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.bg,
      marginBottom: scale(20),
    },
    topBar: {
      paddingTop: verticalScale(52),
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
      paddingHorizontal: scale(24),
      paddingTop: verticalScale(18),
      justifyContent: 'center',
    },
    title: {
      color: theme.text,
      fontSize: moderateScale(28),
      fontWeight: '800',
      textAlign: 'center',
      marginBottom: verticalScale(24),
      letterSpacing: -0.3,
    },
    cardsRow: {
      flexDirection: 'row',
      gap: scale(14),
      width: '100%',
    },
    secondRow: {
      marginTop: verticalScale(14),
    },
    card: {
      flex: 1,
      borderRadius: moderateScale(20),
      overflow: 'hidden',
      backgroundColor: theme.bgElevated,
      borderWidth: 2,
      borderColor: theme.border,
    },
    cardActive: {
      backgroundColor: theme.cta,
      borderColor: theme.cta,
    },
    imageWrap: {
      width: '100%',
      height: verticalScale(150),
      backgroundColor: theme.splash,
    },
    cardImage: {
      width: '100%',
      height: '100%',
    },
    imageTint: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(183,227,59,0.28)',
    },
    cardLabelWrap: {
      paddingVertical: verticalScale(14),
      alignItems: 'center',
      backgroundColor: theme.bgElevated,
    },
    cardLabelWrapActive: {
      backgroundColor: theme.cta,
    },
    cardLabel: {
      color: theme.text,
      fontSize: moderateScale(15),
      fontWeight: '700',
    },
    cardLabelActive: {
      color: theme.ctaText,
    },
    hint: {
      marginTop: verticalScale(18),
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      lineHeight: moderateScale(19),
      textAlign: 'center',
      paddingHorizontal: scale(8),
    },
    footer: {
      paddingHorizontal: scale(24),
      paddingBottom: verticalScale(28),
      paddingTop: verticalScale(8),
      marginBottom: scale(0),
    },
  });
}
