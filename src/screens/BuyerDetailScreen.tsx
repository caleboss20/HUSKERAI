import { useMemo, useState } from 'react';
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
  const [activeCat, setActiveCat] = useState(buyer?.categories[0]?.key ?? '');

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

  const openCompanyChat = () => {
    navigation.navigate('CompanyChat', { buyerId: buyer.id });
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + verticalScale(28) }}
      >
        <View style={styles.heroWrap}>
          <Image source={heroSource} style={styles.heroImage} resizeMode="cover" />
          <Pressable
            style={[styles.backBtn, { top: insets.top + verticalScale(8) }]}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={22} color={theme.text} />
          </Pressable>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.profileTitleRow}>
            <Text style={styles.buyerName}>{buyer.name}</Text>
            <View style={styles.ratingPill}>
              <Ionicons name="star" size={moderateScale(12)} color="#F5B301" />
              <Text style={styles.ratingText}>{buyer.rating.toFixed(1)}</Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <Ionicons name="location" size={moderateScale(14)} color={theme.accent} />
            <Text style={styles.metaText}>{buyer.address}</Text>
          </View>
          {buyer.phone ? (
            <Pressable
              style={styles.metaRow}
              onPress={() => Linking.openURL(`tel:${buyer.phone}`)}
            >
              <Ionicons name="call" size={moderateScale(14)} color={theme.accent} />
              <Text style={styles.metaText}>{buyer.phone}</Text>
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
              <Ionicons name="logo-whatsapp" size={moderateScale(14)} color={theme.accent} />
              <Text style={styles.metaText}>WhatsApp {buyer.whatsapp}</Text>
            </Pressable>
          ) : null}
          <View style={styles.metaRow}>
            <Ionicons name="time-outline" size={moderateScale(14)} color={theme.accent} />
            <Text style={styles.metaText}>{buyer.hours}</Text>
          </View>
          {buyer.verified ? (
            <View style={styles.verifiedRow}>
              <Ionicons
                name="checkmark-circle"
                size={moderateScale(14)}
                color={theme.accent}
              />
              <Text style={styles.verifiedText}>Verified by HuskerAI</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.sectionLabel}>What they buy</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catsRow}
        >
          {buyer.categories.map((cat) => {
            const active = activeCat === cat.key;
            return (
              <Pressable
                key={cat.key}
                onPress={() => setActiveCat(cat.key)}
                style={[styles.catChip, active && styles.catChipActive]}
              >
                <View style={[styles.catIcon, active && styles.catIconActive]}>
                  <Ionicons
                    name={cat.icon}
                    size={moderateScale(18)}
                    color={active ? theme.ctaText : theme.accent}
                  />
                </View>
                {active ? <Text style={styles.catLabel}>{cat.label}</Text> : null}
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.aboutText}>{buyer.about}</Text>

        <View style={styles.offerCard}>
          <View style={styles.imageWrap}>
            <Image source={productSource} style={styles.offerImage} resizeMode="cover" />
            <View style={styles.ratingBadge}>
              <Ionicons name="star" size={moderateScale(12)} color="#F5B301" />
              <Text style={styles.ratingBadgeText}>{buyer.rating.toFixed(1)}</Text>
            </View>
            <View style={styles.locOverlay}>
              <Ionicons name="location" size={moderateScale(12)} color="#FFFFFF" />
              <Text style={styles.locText} numberOfLines={1}>
                Cocoa husks · {buyer.location}
              </Text>
            </View>
          </View>

          <View style={styles.offerBody}>
            <View style={styles.titleRow}>
              <Text style={styles.offerTitle} numberOfLines={1}>
                {buyer.title}
              </Text>
            </View>

            <View style={styles.priceRow}>
              <Text style={styles.marketRate}>{buyer.marketRate}</Text>
              <Text style={styles.offerPrice}>{buyer.offer}</Text>
              <Text style={styles.unitText}>({buyer.unit})</Text>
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
      height: verticalScale(220),
      backgroundColor: theme.bgMuted,
    },
    heroImage: {
      width: '100%',
      height: '100%',
    },
    backBtn: {
      position: 'absolute',
      left: scale(16),
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(20),
      backgroundColor: theme.bgElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    profileCard: {
      marginTop: verticalScale(-28),
      marginHorizontal: scale(16),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(20),
      paddingHorizontal: scale(16),
      paddingVertical: verticalScale(16),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    profileTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(10),
      marginBottom: verticalScale(10),
    },
    buyerName: {
      flex: 1,
      color: theme.text,
      fontSize: moderateScale(20),
      fontWeight: '800',
    },
    ratingPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(4),
      backgroundColor: theme.mode === 'dark' ? '#2A2410' : '#FFF8E7',
      borderRadius: moderateScale(999),
      paddingHorizontal: scale(8),
      paddingVertical: verticalScale(4),
    },
    ratingText: {
      color: theme.text,
      fontSize: moderateScale(12),
      fontWeight: '700',
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: scale(8),
      marginBottom: verticalScale(6),
    },
    metaText: {
      flex: 1,
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      lineHeight: moderateScale(17),
      fontWeight: '500',
    },
    verifiedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(6),
      marginTop: verticalScale(4),
    },
    verifiedText: {
      color: theme.accent,
      fontSize: moderateScale(12),
      fontWeight: '700',
    },
    sectionLabel: {
      marginTop: verticalScale(20),
      marginHorizontal: scale(20),
      marginBottom: verticalScale(12),
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '800',
    },
    catsRow: {
      paddingHorizontal: scale(16),
      gap: scale(10),
    },
    catChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(8),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(999),
      paddingVertical: verticalScale(6),
      paddingHorizontal: scale(6),
      paddingRight: scale(6),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    catChipActive: {
      backgroundColor: theme.successSoft,
      borderColor: theme.cta,
      paddingRight: scale(14),
    },
    catIcon: {
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(20),
      backgroundColor: theme.bgMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    catIconActive: {
      backgroundColor: theme.cta,
    },
    catLabel: {
      color: theme.accent,
      fontSize: moderateScale(13),
      fontWeight: '700',
    },
    aboutText: {
      marginTop: verticalScale(14),
      marginHorizontal: scale(20),
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      lineHeight: moderateScale(19),
    },
    offerCard: {
      marginTop: verticalScale(16),
      marginHorizontal: scale(16),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(22),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      overflow: 'hidden',
    },
    imageWrap: {
      height: verticalScale(168),
      backgroundColor: theme.inputBg,
    },
    offerImage: {
      width: '100%',
      height: '100%',
    },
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
    ratingBadgeText: {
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
    offerBody: {
      paddingHorizontal: scale(14),
      paddingTop: verticalScale(12),
      paddingBottom: verticalScale(14),
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: verticalScale(8),
    },
    offerTitle: {
      flex: 1,
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '800',
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: scale(8),
      marginBottom: verticalScale(14),
    },
    marketRate: {
      color: theme.textMuted,
      fontSize: moderateScale(13),
      fontWeight: '500',
      textDecorationLine: 'line-through',
    },
    offerPrice: {
      color: theme.accent,
      fontSize: moderateScale(18),
      fontWeight: '800',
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
  });
}
