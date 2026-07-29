import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { AppSheetModal } from '../components/AppSheetModal';
import { useApp } from '../context/AppContext';
import {
  deleteListing,
  getListingById,
  listingImageSource,
  markListingSold,
  rescanListing,
} from '../data/marketplace';
import { getRolePermissions } from '../data/rolePermissions';
import type { RootStackParamList } from '../navigation/types';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import { openPhone, openWhatsApp } from '../utils/contact';

type Props = NativeStackScreenProps<RootStackParamList, 'ListingDetail'>;

function daysAgo(iso: string): number {
  return Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));
}

export function ListingDetailScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { userRole, endBuyerCategory } = useApp();
  const perms = getRolePermissions(userRole, endBuyerCategory);
  const [tick, setTick] = useState(0);
  const [sheet, setSheet] = useState<'manage' | null>(null);
  const [rescanning, setRescanning] = useState(false);

  const listing = useMemo(
    () => getListingById(route.params.listingId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [route.params.listingId, tick],
  );

  if (!listing) {
    return (
      <View style={[styles.root, styles.centered, { paddingTop: insets.top }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Text style={styles.missing}>Listing not found</Text>
        <Pressable onPress={() => navigation.goBack()}>
          <Text style={styles.link}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const sold = (listing.status ?? 'active') === 'sold';
  const phone = listing.phone?.trim();
  const whatsapp = (listing.whatsapp || listing.phone)?.trim();
  const canBuy =
    (listing.kind === 'raw_husk' && perms.canBuyHusks) ||
    (listing.kind === 'processed' && perms.canBuyProcessed);
  const isMine = Boolean(listing.mine);

  const handleRescan = async () => {
    if (rescanning) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow photo library access to rescan your husks.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.55,
      base64: true,
    });
    if (picked.canceled || picked.assets.length === 0) return;

    setRescanning(true);
    try {
      const uris = picked.assets.map((asset) =>
        asset.base64 != null ? `data:image/jpeg;base64,${asset.base64}` : asset.uri,
      );
      await rescanListing(listing.id, uris);
      setTick((t) => t + 1);
      Alert.alert('Rescanned', 'Your listing has a fresh grade verification.');
    } catch (err) {
      Alert.alert(
        'Rescan failed',
        err instanceof Error ? err.message : 'Please check your connection and try again.',
      );
    } finally {
      setRescanning(false);
    }
  };

  const messageSeller = () => {
    if (listing.sellerId.startsWith('m')) {
      navigation.navigate('CompanyChat', { buyerId: listing.sellerId });
      return;
    }
    if (whatsapp) {
      openWhatsApp(
        whatsapp,
        `Hi ${listing.sellerName}, I'm interested in "${listing.title}" (${listing.location}${
          listing.grade ? `, Grade ${listing.grade}` : ''
        }) at GHS ${listing.priceGhs}/${listing.unit.toLowerCase()}.`,
      );
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + verticalScale(28) }}
      >
        <View style={styles.heroWrap}>
          <Image
            source={listingImageSource(listing)}
            style={styles.hero}
            resizeMode="cover"
          />
          <Pressable
            style={[styles.backBtn, { top: insets.top + verticalScale(8) }]}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="chevron-back" size={22} color={theme.text} />
          </Pressable>
          {sold ? (
            <View style={styles.soldBadge}>
              <Text style={styles.soldText}>Sold</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{listing.title}</Text>
            <View style={styles.ratingPill}>
              <Ionicons name="star" size={12} color="#F5B301" />
              <Text style={styles.ratingText}>{listing.rating.toFixed(1)}</Text>
            </View>
          </View>

          <Text style={styles.meta}>
            {listing.sellerName} · {listing.productType}
            {listing.grade ? ` · Grade ${listing.grade}` : ''}
            {listing.quantityBags
              ? ` · ${listing.quantityBags} bag${listing.quantityBags === 1 ? '' : 's'}`
              : ''}
            {listing.verified ? ' · Verified' : ''}
          </Text>
          {listing.estimatedFreshWeightKg != null ? (
            <Text style={styles.weightMeta}>
              ~{Math.round(listing.estimatedFreshWeightKg)} kg fresh (AI estimate from scan)
            </Text>
          ) : null}

          <View style={styles.priceRow}>
            <Text style={styles.price}>GHS {listing.priceGhs}</Text>
            <Text style={styles.unit}>({listing.unit})</Text>
            {listing.aiPriced ? (
              <Text style={styles.aiTag}>AI estimate</Text>
            ) : null}
          </View>

          {listing.gradeVerifiedAt ? (
            <View style={[styles.verifyPill, listing.gradeStale && styles.verifyPillStale]}>
              <Ionicons
                name={listing.gradeStale ? 'alert-circle-outline' : 'checkmark-circle-outline'}
                size={14}
                color={listing.gradeStale ? theme.danger : theme.textMuted}
              />
              <Text style={[styles.verifyText, listing.gradeStale && styles.verifyTextStale]}>
                {listing.gradeStale
                  ? `Grade verified ${daysAgo(listing.gradeVerifiedAt)} days ago — needs a rescan before it can be ordered`
                  : `Grade verified ${daysAgo(listing.gradeVerifiedAt)} day${daysAgo(listing.gradeVerifiedAt) === 1 ? '' : 's'} ago`}
              </Text>
            </View>
          ) : null}

          {isMine && listing.gradeStale ? (
            <View style={styles.rescanBanner}>
              <Ionicons name="scan-outline" size={18} color={theme.danger} />
              <Text style={styles.rescanBannerText}>
                This listing's grade verification has expired. Rescan to keep it orderable.
              </Text>
              <Pressable
                style={styles.rescanBtn}
                onPress={handleRescan}
                disabled={rescanning}
                accessibilityLabel="Rescan husks"
              >
                {rescanning ? (
                  <ActivityIndicator size="small" color={theme.ctaText} />
                ) : (
                  <Text style={styles.rescanBtnText}>Rescan</Text>
                )}
              </Pressable>
            </View>
          ) : null}

          <View style={styles.infoCard}>
            <InfoRow
              styles={styles}
              theme={theme}
              icon="location-outline"
              label={listing.location}
            />
            {phone ? (
              <Pressable onPress={() => openPhone(phone)}>
                <InfoRow
                  styles={styles}
                  theme={theme}
                  icon="call-outline"
                  label={phone}
                  action
                />
              </Pressable>
            ) : null}
            {whatsapp ? (
              <Pressable onPress={() => openWhatsApp(whatsapp)}>
                <InfoRow
                  styles={styles}
                  theme={theme}
                  icon="logo-whatsapp"
                  label={`WhatsApp ${whatsapp}`}
                  action
                />
              </Pressable>
            ) : null}
          </View>

          <Text style={styles.section}>About</Text>
          <Text style={styles.about}>{listing.about}</Text>

          {!sold ? (
            <View style={styles.actions}>
              {phone ? (
                <Pressable style={styles.secondaryBtn} onPress={() => openPhone(phone)}>
                  <Ionicons name="call" size={16} color={theme.text} />
                  <Text style={styles.secondaryText}>Call</Text>
                </Pressable>
              ) : null}
              {whatsapp ? (
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => openWhatsApp(whatsapp)}
                >
                  <Ionicons name="logo-whatsapp" size={16} color={theme.text} />
                  <Text style={styles.secondaryText}>WhatsApp</Text>
                </Pressable>
              ) : null}
              {listing.sellerId.startsWith('m') ? (
                <Pressable style={styles.secondaryBtn} onPress={messageSeller}>
                  <Ionicons name="chatbubble-outline" size={16} color={theme.text} />
                  <Text style={styles.secondaryText}>Message</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {!sold && canBuy && listing.gradeStale ? (
            <View style={[styles.primaryBtn, styles.primaryBtnDisabled]}>
              <Text style={styles.primaryTextDisabled}>Awaiting rescan — not orderable</Text>
            </View>
          ) : !sold && canBuy ? (
            <Pressable
              style={styles.primaryBtn}
              onPress={() =>
                navigation.navigate('ConfirmPurchase', { listingId: listing.id })
              }
            >
              <Text style={styles.primaryText}>
                {listing.kind === 'raw_husk' ? 'Buy husks' : 'Buy product'}
              </Text>
            </Pressable>
          ) : null}

          {isMine ? (
            <Pressable style={styles.manageBtn} onPress={() => setSheet('manage')}>
              <Text style={styles.manageText}>Manage listing</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      <AppSheetModal
        visible={sheet === 'manage'}
        title="Manage listing"
        message="Update this offer for buyers on the market."
        options={[
          { key: 'edit', label: 'Edit details' },
          {
            key: 'sold',
            label: 'Mark as sold',
            subtitle: 'Hide from other buyers',
          },
          { key: 'delete', label: 'Delete listing', danger: true },
        ]}
        onSelect={(key) => {
          if (key === 'edit') {
            setSheet(null);
            navigation.navigate('CreateListing', { listingId: listing.id });
            return;
          }
          if (key === 'sold') {
            setSheet(null);
            void markListingSold(listing.id).then(() => setTick((t) => t + 1));
            return;
          }
          if (key === 'delete') {
            setSheet(null);
            void deleteListing(listing.id).then(() => navigation.goBack());
          }
        }}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

function InfoRow({
  styles,
  theme,
  icon,
  label,
  action,
}: {
  styles: ReturnType<typeof makeStyles>;
  theme: AppTheme;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  action?: boolean;
}) {
  return (
    <View style={styles.infoRow}>
      <Ionicons
        name={icon}
        size={16}
        color={action ? theme.accent : theme.textMuted}
      />
      <Text style={[styles.infoText, action && styles.infoAction]}>{label}</Text>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.bg },
    centered: { alignItems: 'center', justifyContent: 'center' },
    missing: { color: theme.text, fontWeight: '800', fontSize: moderateScale(18) },
    link: { marginTop: 12, color: theme.accent, fontWeight: '700' },
    heroWrap: { height: verticalScale(240), backgroundColor: theme.bgMuted },
    hero: { width: '100%', height: '100%' },
    backBtn: {
      position: 'absolute',
      left: scale(12),
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(20),
      backgroundColor: theme.bgElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    soldBadge: {
      position: 'absolute',
      right: scale(14),
      bottom: verticalScale(14),
      backgroundColor: theme.danger,
      paddingHorizontal: scale(10),
      paddingVertical: verticalScale(4),
      borderRadius: moderateScale(8),
    },
    soldText: { color: '#fff', fontWeight: '800', fontSize: moderateScale(12) },
    body: { paddingHorizontal: scale(18), paddingTop: verticalScale(16) },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: scale(10),
    },
    title: {
      flex: 1,
      color: theme.text,
      fontSize: moderateScale(22),
      fontWeight: '800',
    },
    ratingPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.bgMuted,
      paddingHorizontal: scale(8),
      paddingVertical: verticalScale(4),
      borderRadius: moderateScale(999),
    },
    ratingText: { color: theme.text, fontWeight: '700', fontSize: moderateScale(12) },
    meta: {
      marginTop: verticalScale(6),
      color: theme.textSecondary,
      fontSize: moderateScale(13),
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: scale(6),
      marginTop: verticalScale(12),
    },
    price: {
      color: theme.accent,
      fontSize: moderateScale(24),
      fontWeight: '800',
    },
    unit: { color: theme.textMuted, fontSize: moderateScale(13) },
    aiTag: {
      marginLeft: scale(8),
      color: theme.accent,
      fontSize: moderateScale(11),
      fontWeight: '800',
    },
    weightMeta: {
      marginTop: verticalScale(2),
      color: theme.textMuted,
      fontSize: moderateScale(12),
    },
    verifyPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(6),
      alignSelf: 'flex-start',
      marginTop: verticalScale(10),
      paddingHorizontal: scale(10),
      paddingVertical: verticalScale(5),
      borderRadius: moderateScale(999),
      backgroundColor: theme.bgMuted,
    },
    verifyPillStale: {
      backgroundColor: theme.mode === 'dark' ? '#2A1210' : '#FDECEA',
    },
    verifyText: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      fontWeight: '600',
    },
    verifyTextStale: {
      color: theme.danger,
    },
    rescanBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(10),
      marginTop: verticalScale(12),
      padding: scale(12),
      borderRadius: moderateScale(14),
      borderWidth: 1,
      borderColor: theme.danger,
      backgroundColor: theme.mode === 'dark' ? '#2A1210' : '#FDECEA',
    },
    rescanBannerText: {
      flex: 1,
      color: theme.text,
      fontSize: moderateScale(12),
      lineHeight: moderateScale(16),
    },
    rescanBtn: {
      backgroundColor: theme.danger,
      borderRadius: moderateScale(10),
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(8),
      minWidth: scale(64),
      alignItems: 'center',
    },
    rescanBtnText: {
      color: '#fff',
      fontWeight: '800',
      fontSize: moderateScale(12),
    },
    infoCard: {
      marginTop: verticalScale(16),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(14),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      padding: scale(14),
      gap: verticalScale(10),
    },
    infoRow: { flexDirection: 'row', alignItems: 'center', gap: scale(10) },
    infoText: { color: theme.text, fontSize: moderateScale(14), flex: 1 },
    infoAction: { color: theme.accent, fontWeight: '700' },
    section: {
      marginTop: verticalScale(18),
      marginBottom: verticalScale(6),
      color: theme.text,
      fontWeight: '800',
      fontSize: moderateScale(15),
    },
    about: {
      color: theme.textSecondary,
      fontSize: moderateScale(14),
      lineHeight: moderateScale(21),
    },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: scale(8),
      marginTop: verticalScale(18),
    },
    secondaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(6),
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(10),
      borderRadius: moderateScale(12),
      borderWidth: 1.5,
      borderColor: theme.border,
      backgroundColor: theme.bgElevated,
    },
    secondaryText: { color: theme.text, fontWeight: '700', fontSize: moderateScale(13) },
    primaryBtn: {
      marginTop: verticalScale(12),
      height: verticalScale(50),
      borderRadius: moderateScale(14),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryText: {
      color: theme.ctaText,
      fontWeight: '800',
      fontSize: moderateScale(15),
    },
    primaryBtnDisabled: {
      backgroundColor: theme.bgMuted,
    },
    primaryTextDisabled: {
      color: theme.textMuted,
      fontWeight: '800',
      fontSize: moderateScale(14),
    },
    manageBtn: {
      marginTop: verticalScale(10),
      height: verticalScale(46),
      borderRadius: moderateScale(14),
      borderWidth: 1.5,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.bgMuted,
    },
    manageText: { color: theme.text, fontWeight: '700', fontSize: moderateScale(14) },
  });
}
