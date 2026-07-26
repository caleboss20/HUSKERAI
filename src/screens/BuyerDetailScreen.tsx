import { useMemo } from 'react';
import {
  Image,
  Linking,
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
import { getBuyerById } from '../data/marketplace';
import { getRolePermissions } from '../data/rolePermissions';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'BuyerDetail'>;

const PLANT = require('../../assets/images/manufacturer-plant.png');

export function BuyerDetailScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { userRole, endBuyerCategory } = useApp();
  const perms = getRolePermissions(userRole, endBuyerCategory);
  const buyer = useMemo(() => getBuyerById(route.params.buyerId), [route.params.buyerId]);

  if (!buyer) {
    return (
      <View style={[styles.root, styles.centered]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Text style={styles.missingTitle}>Buyer not found</Text>
        <Pressable style={styles.backLink} onPress={() => navigation.goBack()}>
          <Text style={styles.backLinkText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const heroSource = buyer.heroImage || PLANT;
  const productSource = buyer.image;
  const focusLine = buyer.categories
    .slice(0, 4)
    .map((cat) => cat.label)
    .join('  ·  ');

  const openCompanyChat = () => {
    navigation.navigate('CompanyChat', { buyerId: buyer.id });
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + verticalScale(36) }}
      >
        <View style={styles.heroWrap}>
          <Image source={heroSource} style={styles.heroImage} resizeMode="cover" />
          <View style={styles.heroScrim} />
          <Pressable
            style={[styles.backBtn, { top: insets.top + verticalScale(10) }]}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={22} color={theme.text} />
          </Pressable>
        </View>

        <View style={styles.profileBlock}>
          <View style={styles.profileHeader}>
            <View style={styles.nameBlock}>
              <Text style={styles.buyerName}>{buyer.name}</Text>
              <Text style={styles.buyerTitle}>{buyer.title}</Text>
            </View>
            <View style={styles.ratingPlain}>
              <Ionicons name="star" size={moderateScale(13)} color="#C4A35A" />
              <Text style={styles.ratingText}>{buyer.rating.toFixed(1)}</Text>
            </View>
          </View>

          {buyer.verified ? (
            <Text style={styles.verifiedText}>Verified buyer on HuskerAI</Text>
          ) : null}

          <View style={styles.metaBlock}>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Location</Text>
              <Text style={styles.metaValue}>{buyer.address}</Text>
            </View>
            {buyer.phone ? (
              <Pressable
                style={styles.metaRow}
                onPress={() => Linking.openURL(`tel:${buyer.phone}`)}
              >
                <Text style={styles.metaLabel}>Phone</Text>
                <Text style={[styles.metaValue, styles.metaLink]}>{buyer.phone}</Text>
              </Pressable>
            ) : null}
            {buyer.whatsapp ? (
              <Pressable
                style={styles.metaRow}
                onPress={() => {
                  const digits = buyer.whatsapp!.replace(/\D/g, '');
                  const intl = digits.startsWith('0')
                    ? `233${digits.slice(1)}`
                    : digits;
                  Linking.openURL(`https://wa.me/${intl}`);
                }}
              >
                <Text style={styles.metaLabel}>WhatsApp</Text>
                <Text style={[styles.metaValue, styles.metaLink]}>{buyer.whatsapp}</Text>
              </Pressable>
            ) : null}
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Hours</Text>
              <Text style={styles.metaValue}>{buyer.hours}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <Text style={styles.sectionEyebrow}>About</Text>
          <Text style={styles.aboutText}>{buyer.about}</Text>

          <Text style={[styles.sectionEyebrow, styles.focusEyebrow]}>Focus</Text>
          <Text style={styles.focusLine}>{focusLine}</Text>
        </View>

        <View style={styles.offerCard}>
          <View style={styles.imageWrap}>
            <Image source={productSource} style={styles.offerImage} resizeMode="cover" />
            <View style={styles.locOverlay}>
              <Text style={styles.locText} numberOfLines={1}>
                {buyer.location}
              </Text>
            </View>
          </View>

          <View style={styles.offerBody}>
            <Text style={styles.offerTitle}>{buyer.title}</Text>
            <Text style={styles.offerHint}>Current husk buying rate</Text>

            <View style={styles.priceRow}>
              <Text style={styles.marketRate}>{buyer.marketRate}</Text>
              <Text style={styles.offerPrice}>{buyer.offer}</Text>
              <Text style={styles.unitText}>{buyer.unit}</Text>
            </View>

            <View style={styles.actionsRow}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={openCompanyChat}
                accessibilityLabel={`Message ${buyer.name}`}
              >
                <Text style={styles.secondaryBtnText}>Message</Text>
              </Pressable>
              {perms.canSellHusks ? (
                <Pressable
                  style={styles.primaryBtn}
                  onPress={() =>
                    navigation.navigate('ConfirmSale', { buyerId: buyer.id })
                  }
                  accessibilityLabel={`Sell to ${buyer.name}`}
                >
                  <Text style={styles.primaryBtnText}>Sell now</Text>
                </Pressable>
              ) : perms.canBuyProcessed || perms.canBuyHusks ? (
                <Pressable
                  style={styles.primaryBtn}
                  onPress={() => navigation.navigate('Main')}
                  accessibilityLabel="Browse market"
                >
                  <Text style={styles.primaryBtnText}>Browse market</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    centered: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: scale(24),
    },
    missingTitle: {
      fontSize: moderateScale(16),
      fontWeight: '700',
      color: theme.text,
    },
    backLink: {
      marginTop: verticalScale(12),
    },
    backLinkText: {
      color: theme.accent,
      fontWeight: '700',
    },
    heroWrap: {
      height: verticalScale(240),
      backgroundColor: theme.bgMuted,
    },
    heroImage: {
      width: '100%',
      height: '100%',
    },
    heroScrim: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(0,0,0,0.18)',
    },
    backBtn: {
      position: 'absolute',
      left: scale(16),
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(12),
      backgroundColor: theme.bgElevated,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    profileBlock: {
      marginTop: verticalScale(-36),
      marginHorizontal: scale(16),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(18),
      paddingHorizontal: scale(22),
      paddingTop: verticalScale(24),
      paddingBottom: verticalScale(26),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    profileHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: scale(14),
      marginBottom: verticalScale(10),
    },
    nameBlock: {
      flex: 1,
      gap: verticalScale(6),
    },
    buyerName: {
      color: theme.text,
      fontSize: moderateScale(22),
      fontWeight: '700',
      letterSpacing: -0.3,
      lineHeight: moderateScale(28),
    },
    buyerTitle: {
      color: theme.textSecondary,
      fontSize: moderateScale(14),
      fontWeight: '500',
      lineHeight: moderateScale(20),
    },
    ratingPlain: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(4),
      paddingTop: verticalScale(4),
    },
    ratingText: {
      color: theme.text,
      fontSize: moderateScale(13),
      fontWeight: '600',
    },
    verifiedText: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      fontWeight: '500',
      marginBottom: verticalScale(20),
      letterSpacing: 0.1,
    },
    metaBlock: {
      gap: verticalScale(16),
    },
    metaRow: {
      gap: verticalScale(4),
    },
    metaLabel: {
      color: theme.textMuted,
      fontSize: moderateScale(11),
      fontWeight: '600',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    metaValue: {
      color: theme.text,
      fontSize: moderateScale(14),
      fontWeight: '500',
      lineHeight: moderateScale(21),
    },
    metaLink: {
      color: theme.accent,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.border,
      marginVertical: verticalScale(22),
    },
    sectionEyebrow: {
      color: theme.textMuted,
      fontSize: moderateScale(11),
      fontWeight: '600',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      marginBottom: verticalScale(10),
    },
    focusEyebrow: {
      marginTop: verticalScale(22),
    },
    aboutText: {
      color: theme.textSecondary,
      fontSize: moderateScale(14),
      lineHeight: moderateScale(23),
      fontWeight: '400',
    },
    focusLine: {
      color: theme.text,
      fontSize: moderateScale(14),
      fontWeight: '500',
      lineHeight: moderateScale(22),
      letterSpacing: 0.1,
    },
    offerCard: {
      marginTop: verticalScale(20),
      marginHorizontal: scale(16),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(18),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      overflow: 'hidden',
    },
    imageWrap: {
      height: verticalScale(172),
      backgroundColor: theme.inputBg,
    },
    offerImage: {
      width: '100%',
      height: '100%',
    },
    locOverlay: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: scale(18),
      paddingVertical: verticalScale(12),
      backgroundColor: 'rgba(0,0,0,0.4)',
    },
    locText: {
      color: '#FFFFFF',
      fontSize: moderateScale(12),
      fontWeight: '600',
      letterSpacing: 0.2,
    },
    offerBody: {
      paddingHorizontal: scale(20),
      paddingTop: verticalScale(18),
      paddingBottom: verticalScale(20),
    },
    offerTitle: {
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '700',
      marginBottom: verticalScale(6),
      lineHeight: moderateScale(22),
    },
    offerHint: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      fontWeight: '500',
      marginBottom: verticalScale(12),
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: scale(8),
      marginBottom: verticalScale(18),
    },
    marketRate: {
      color: theme.textMuted,
      fontSize: moderateScale(13),
      fontWeight: '500',
      textDecorationLine: 'line-through',
    },
    offerPrice: {
      color: theme.text,
      fontSize: moderateScale(20),
      fontWeight: '700',
    },
    unitText: {
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      fontWeight: '500',
    },
    actionsRow: {
      flexDirection: 'row',
      gap: scale(10),
    },
    secondaryBtn: {
      flex: 1,
      height: verticalScale(48),
      borderRadius: moderateScale(12),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.bgElevated,
    },
    secondaryBtnText: {
      color: theme.text,
      fontSize: moderateScale(14),
      fontWeight: '600',
    },
    primaryBtn: {
      flex: 1,
      height: verticalScale(48),
      borderRadius: moderateScale(12),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnText: {
      color: theme.ctaText,
      fontSize: moderateScale(14),
      fontWeight: '700',
    },
  });
}
