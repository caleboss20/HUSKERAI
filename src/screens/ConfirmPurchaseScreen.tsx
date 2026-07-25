import { useMemo, useState } from 'react';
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
import { PrimaryCtaButton } from '../components/PrimaryCtaButton';
import { createOrder, getListingById, listingImageSource } from '../data/marketplace';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ConfirmPurchase'>;

const DEAL_STEPS = ['Request', 'Confirm', 'Pickup'] as const;

export function ConfirmPurchaseScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const listing = useMemo(
    () => getListingById(route.params.listingId),
    [route.params.listingId],
  );
  const [qty, setQty] = useState(1);
  const [submitted, setSubmitted] = useState(false);

  const total = (listing?.priceGhs ?? 0) * qty;

  if (!listing) {
    return (
      <View style={[styles.root, styles.centered]}>
        <Text style={styles.missingTitle}>Listing not found</Text>
        <Pressable onPress={() => navigation.goBack()}>
          <Text style={styles.link}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  if (submitted) {
    return (
      <View style={[styles.root, styles.centered, { paddingTop: insets.top }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={styles.successIcon}>
          <Ionicons name="checkmark" size={moderateScale(36)} color={theme.ctaText} />
        </View>
        <Text style={styles.successTitle}>Purchase request sent</Text>
        <Text style={styles.successBody}>
          {listing.sellerName} will review your order for {qty}{' '}
          {qty === 1 ? 'unit' : 'units'} of {listing.title}.
        </Text>
        <PrimaryCtaButton
          label="View my orders"
          onPress={() => navigation.replace('MyOrders')}
          style={styles.successCta}
        />
        <Pressable
          style={styles.secondaryLink}
          onPress={() => navigation.navigate('Main')}
        >
          <Text style={styles.link}>Back to market</Text>
        </Pressable>
      </View>
    );
  }

  const changeQty = (delta: number) => {
    setQty((prev) => Math.min(99, Math.max(1, prev + delta)));
  };

  const handleConfirm = () => {
    createOrder({
      listingId: listing.id,
      buyerId: listing.sellerId.startsWith('m') ? listing.sellerId : null,
      counterpartyName: listing.sellerName,
      title: listing.title,
      quantity: qty,
      grade: listing.grade ?? null,
      unitPriceGhs: listing.priceGhs,
      side: 'buy',
      tag: listing.productType,
      location: listing.location,
      rating: listing.rating,
      image: listing.image,
      phone: listing.phone,
      whatsapp: listing.whatsapp || listing.phone,
    });
    setSubmitted(true);
  };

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
        <Text style={styles.headerTitle}>Confirm purchase</Text>
        <View style={styles.backBtnPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + verticalScale(24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stepsRow}>
          {DEAL_STEPS.map((step, index) => (
            <View key={step} style={styles.stepItem}>
              <View
                style={[
                  styles.stepDot,
                  index === 0 && styles.stepDotActive,
                ]}
              >
                <Text
                  style={[
                    styles.stepNum,
                    index === 0 && styles.stepNumActive,
                  ]}
                >
                  {index + 1}
                </Text>
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  index === 0 && styles.stepLabelActive,
                ]}
              >
                {step}
              </Text>
              {index < DEAL_STEPS.length - 1 ? (
                <View style={styles.stepConnector} />
              ) : null}
            </View>
          ))}
        </View>

        <View style={styles.productRow}>
          <Image
            source={listingImageSource(listing)}
            style={styles.thumb}
            resizeMode="cover"
          />
          <View style={styles.productCopy}>
            <Text style={styles.productName}>{listing.title}</Text>
            <Text style={styles.productMeta} numberOfLines={1}>
              {listing.sellerName} · {listing.location}
            </Text>
            {listing.phone ? (
              <Text style={styles.productPhone}>Phone · {listing.phone}</Text>
            ) : null}
            <Text style={styles.productRate}>
              GHS {listing.priceGhs}{' '}
              <Text style={styles.productUnit}>({listing.unit})</Text>
            </Text>
          </View>
        </View>

        <Text style={styles.label}>How many {listing.unit.toLowerCase()}?</Text>
        <View style={styles.stepper}>
          <Pressable
            style={styles.stepBtn}
            onPress={() => changeQty(-1)}
            accessibilityLabel="Fewer units"
          >
            <Ionicons name="remove" size={22} color={theme.text} />
          </Pressable>
          <Text style={styles.qtyValue}>{qty}</Text>
          <Pressable
            style={styles.stepBtn}
            onPress={() => changeQty(1)}
            accessibilityLabel="More units"
          >
            <Ionicons name="add" size={22} color={theme.text} />
          </Pressable>
        </View>

        <View style={styles.summary}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryKey}>Unit price</Text>
            <Text style={styles.summaryVal}>GHS {listing.priceGhs}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryKey}>Quantity</Text>
            <Text style={styles.summaryVal}>{qty}</Text>
          </View>
          {listing.phone ? (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>Seller phone</Text>
              <Text style={styles.summaryVal}>{listing.phone}</Text>
            </View>
          ) : null}
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={styles.totalKey}>You pay</Text>
            <Text style={styles.totalVal}>GHS {total}</Text>
          </View>
        </View>

        <Text style={styles.note}>
          This sends a purchase request to the seller. They confirm before delivery or payment.
        </Text>

        <PrimaryCtaButton
          label="Send purchase request"
          onPress={handleConfirm}
          style={styles.cta}
        />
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
      paddingHorizontal: scale(28),
    },
    missingTitle: {
      fontSize: moderateScale(16),
      fontWeight: '700',
      color: theme.text,
      marginBottom: verticalScale(10),
    },
    link: {
      color: theme.accent,
      fontWeight: '700',
    },
    secondaryLink: {
      marginTop: verticalScale(16),
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: scale(16),
      paddingBottom: verticalScale(10),
    },
    backBtn: {
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(20),
      backgroundColor: theme.bgMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    backBtnPlaceholder: {
      width: moderateScale(40),
    },
    headerTitle: {
      color: theme.text,
      fontSize: moderateScale(17),
      fontWeight: '800',
    },
    content: {
      paddingHorizontal: scale(20),
      paddingTop: verticalScale(8),
    },
    stepsRow: {
      flexDirection: 'row',
      marginBottom: verticalScale(18),
      paddingHorizontal: scale(4),
    },
    stepItem: {
      flex: 1,
      alignItems: 'center',
      position: 'relative',
    },
    stepDot: {
      width: moderateScale(28),
      height: moderateScale(28),
      borderRadius: moderateScale(14),
      backgroundColor: theme.bgMuted,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: verticalScale(6),
      borderWidth: 1.5,
      borderColor: theme.border,
    },
    stepDotActive: {
      backgroundColor: theme.cta,
      borderColor: theme.cta,
    },
    stepNum: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      fontWeight: '800',
    },
    stepNumActive: {
      color: theme.ctaText,
    },
    stepLabel: {
      color: theme.textMuted,
      fontSize: moderateScale(11),
      fontWeight: '600',
    },
    stepLabelActive: {
      color: theme.text,
      fontWeight: '800',
    },
    stepConnector: {
      position: 'absolute',
      top: moderateScale(13),
      left: '60%',
      right: '-40%',
      height: 2,
      backgroundColor: theme.border,
    },
    productRow: {
      flexDirection: 'row',
      gap: scale(12),
      marginBottom: verticalScale(22),
      padding: scale(12),
      borderRadius: moderateScale(16),
      backgroundColor: theme.bgElevated,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    thumb: {
      width: moderateScale(64),
      height: moderateScale(64),
      borderRadius: moderateScale(14),
      backgroundColor: theme.inputBg,
    },
    productCopy: {
      flex: 1,
      justifyContent: 'center',
    },
    productName: {
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '800',
    },
    productMeta: {
      marginTop: verticalScale(2),
      color: theme.textSecondary,
      fontSize: moderateScale(12),
    },
    productPhone: {
      marginTop: verticalScale(2),
      color: theme.textMuted,
      fontSize: moderateScale(12),
      fontWeight: '600',
    },
    productRate: {
      marginTop: verticalScale(4),
      color: theme.accent,
      fontSize: moderateScale(14),
      fontWeight: '800',
    },
    productUnit: {
      color: theme.textSecondary,
      fontWeight: '500',
      fontSize: moderateScale(12),
    },
    label: {
      color: theme.text,
      fontSize: moderateScale(14),
      fontWeight: '700',
      marginBottom: verticalScale(10),
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(16),
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(10),
      marginBottom: verticalScale(20),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    stepBtn: {
      width: moderateScale(44),
      height: moderateScale(44),
      borderRadius: moderateScale(22),
      backgroundColor: theme.bgMuted,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    qtyValue: {
      color: theme.text,
      fontSize: moderateScale(28),
      fontWeight: '800',
    },
    summary: {
      borderRadius: moderateScale(16),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      backgroundColor: theme.bgElevated,
      paddingHorizontal: scale(16),
      paddingVertical: verticalScale(14),
      marginBottom: verticalScale(14),
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: verticalScale(8),
    },
    summaryKey: {
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      fontWeight: '500',
    },
    summaryVal: {
      color: theme.text,
      fontSize: moderateScale(13),
      fontWeight: '700',
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.border,
      marginVertical: verticalScale(6),
    },
    totalKey: {
      color: theme.text,
      fontSize: moderateScale(15),
      fontWeight: '800',
    },
    totalVal: {
      color: theme.accent,
      fontSize: moderateScale(18),
      fontWeight: '800',
    },
    note: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      lineHeight: moderateScale(18),
      marginBottom: verticalScale(20),
    },
    cta: {
      width: '100%',
    },
    successIcon: {
      width: moderateScale(72),
      height: moderateScale(72),
      borderRadius: moderateScale(36),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: verticalScale(16),
    },
    successTitle: {
      color: theme.text,
      fontSize: moderateScale(22),
      fontWeight: '800',
      marginBottom: verticalScale(8),
    },
    successBody: {
      color: theme.textSecondary,
      fontSize: moderateScale(14),
      textAlign: 'center',
      lineHeight: moderateScale(20),
      marginBottom: verticalScale(24),
    },
    successCta: {
      width: '100%',
    },
  });
}
