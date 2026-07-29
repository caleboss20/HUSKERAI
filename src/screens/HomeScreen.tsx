import { useCallback, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { ProfileDrawer } from '../components/ProfileDrawer';
import { useApp } from '../context/AppContext';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import { getEndBuyerCategory } from '../data/endBuyerCategories';
import { getRolePermissions } from '../data/rolePermissions';
import { navigationRef } from '../navigation/MainStackNavigator';
import type { TabParamList } from '../navigation/types';
import type { UserRole } from '../types';
import { hydrateMarketplace, hydrateOrders } from '../data/marketplace';
import { loadListingDraft } from '../utils/listingDraft';
import { getUnreadNotifCount } from '../utils/notifications';

type TabNav = BottomTabNavigationProp<TabParamList, 'Home'>;

type GridItem = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  onPress: () => void;
};

type TipCard = {
  id: string;
  title: string;
  blurb: string;
  image: number;
};

function marketCopyForRole(
  role: UserRole,
  endBuyerTitle?: string,
): {
  sellLabel: string;
  marketLabel: string;
  bannerTitle: string;
  bannerSub: string;
  bannerCta: string;
} {
  if (role === 'manufacturer') {
    return {
      sellLabel: 'Buy husks',
      marketLabel: 'Husk market',
      bannerTitle: 'Farmers selling husks',
      bannerSub: 'See Grade A–B lots from farmers ready to sell.',
      bannerCta: 'View farmers',
    };
  }
  if (role === 'end_buyer') {
    return {
      sellLabel: 'Find products',
      marketLabel: 'Buy products',
      bannerTitle: endBuyerTitle
        ? `Mills for ${endBuyerTitle}`
        : 'Mills selling products',
      bannerSub: 'Manufacturers listing feed, biochar, and husk products.',
      bannerCta: 'View mills',
    };
  }
  return {
    sellLabel: 'Sell husks',
    marketLabel: 'Find buyers',
    bannerTitle: 'Manufacturers buying husks',
    bannerSub: 'Feed mills near you want Grade A–B lots.',
    bannerCta: 'View manufacturers',
  };
}

const TIPS: TipCard[] = [
  {
    id: '1',
    title: 'Sell Grade A fresh for feed',
    blurb: 'Feed mills pay more for fresh, high-quality Grade A husks.',
    image: require('../../assets/images/myhusk.png'),
  },
  {
    id: '2',
    title: 'Scan before you sell',
    blurb: 'AI grades quality so you can price with confidence.',
    image: require('../../assets/images/tip-scan-husk.png'),
  },
  {
    id: '3',
    title: 'Buyers need volume',
    blurb: 'Manufacturers pay more for bulk lots from several farms.',
    image: require('../../assets/images/tip-bulk-bags.png'),
  },
];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'H';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function Dashboard() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<TabNav>();
  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { userRole, endBuyerCategory, authDraft, goToChat, avatarUri } =
    useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const name = authDraft.fullName?.trim().split(/\s+/)[0] || 'there';
  const fullName = authDraft.fullName?.trim() || 'Husker member';
  const avatarInitials = initials(fullName);
  const dayGreeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);
  const displayTitle =
    name === 'there'
      ? 'Welcome'
      : `${name.charAt(0).toUpperCase()}${name.slice(1)}`;

  const [notifCount, setNotifCount] = useState(0);
  const [draftBanner, setDraftBanner] = useState(false);

  useFocusEffect(
    useCallback(() => {
      // Home can be the first screen visited after login - the notification badge is derived
      // from order/listing state, so make sure both caches are populated before counting.
      void Promise.all([hydrateOrders(), hydrateMarketplace()]).then(() =>
        getUnreadNotifCount().then(setNotifCount),
      );
      void loadListingDraft().then((d) => setDraftBanner(Boolean(d?.title || d?.imageUri)));
    }, []),
  );

  const goToMarketSearch = () => {
    const q = searchQuery.trim();
    navigation.navigate('Marketplace', q ? { q } : undefined);
  };

  const endBuyer = getEndBuyerCategory(endBuyerCategory);
  const perms = getRolePermissions(userRole, endBuyerCategory);
  const marketCopy = marketCopyForRole(userRole, endBuyer?.title);

  const grid: GridItem[] = [
    ...(perms.canScanHusks
      ? [
          {
            key: 'scan',
            label: 'Scan husks',
            icon: 'scan' as const,
            tint: '#E8F5C8',
            onPress: () => navigation.navigate('Scan'),
          },
        ]
      : []),
    // "Sell" starts a new listing directly for roles that can list; for a browse-only role
    // (end_buyer) it would just be a second "Market" tile, so it's dropped instead of duplicated.
    ...(perms.canCreateListing
      ? [
          {
            key: 'sell',
            label: marketCopy.sellLabel,
            icon: 'pricetag' as const,
            tint: '#FFF3D6',
            onPress: () => {
              if (navigationRef.isReady()) navigationRef.navigate('CreateListing');
            },
          },
        ]
      : []),
    {
      key: 'market',
      label: marketCopy.marketLabel,
      icon: 'storefront',
      tint: '#DCEBFF',
      onPress: () => navigation.navigate('Marketplace'),
    },
    {
      key: 'ai',
      label: 'Ask AI',
      icon: 'chatbubbles',
      tint: '#E6D9FF',
      onPress: () => goToChat(),
    },
    {
      key: 'pickup',
      label: 'Collection',
      icon: 'bus',
      tint: '#FFE0D6',
      onPress: () => {
        if (navigationRef.isReady()) {
          navigationRef.navigate('MyOrders');
        }
      },
    },
    {
      key: 'tips',
      label: 'Tips',
      icon: 'book',
      tint: '#F0E6D8',
      onPress: () => {
        if (navigationRef.isReady()) navigationRef.navigate('Tips');
      },
    },
    {
      key: 'profile',
      label: 'Profile',
      icon: 'person',
      tint: '#E8E8E8',
      onPress: () => navigation.navigate('Profile'),
    },
  ];

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <View style={[styles.header, { paddingTop: insets.top + verticalScale(8) }]}>
        <View style={styles.headerTop}>
          <Pressable
            style={styles.brandRow}
            onPress={() => setDrawerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Open profile menu"
          >
            <View style={styles.logoMark}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.logoAvatar} />
              ) : (
                <Text style={styles.logoInitials}>{avatarInitials}</Text>
              )}
            </View>
            <View style={styles.greetingCol}>
              <Text style={styles.greetingLine}>{dayGreeting}</Text>
              <Text style={styles.nameLine} numberOfLines={1}>
                {displayTitle}
              </Text>
            </View>
          </Pressable>
          <View style={styles.headerActions}>
            <Pressable
              style={styles.iconBtn}
              onPress={() => goToChat()}
              accessibilityLabel="Messages"
            >
              <Ionicons name="chatbubble-ellipses-outline" size={moderateScale(20)} color={theme.splashText} />
            </Pressable>
            <Pressable
              style={styles.iconBtn}
              onPress={() => {
                if (navigationRef.isReady()) navigationRef.navigate('Notifications');
              }}
              accessibilityLabel="Notifications"
            >
              <Ionicons name="notifications-outline" size={moderateScale(20)} color={theme.splashText} />
              {notifCount > 0 ? (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>
                    {notifCount > 9 ? '9+' : String(notifCount)}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>

        <View style={styles.searchWrap}>
          <Pressable
            onPress={goToMarketSearch}
            accessibilityLabel="Search marketplace"
            hitSlop={8}
          >
            <Ionicons name="search" size={moderateScale(16)} color={theme.textMuted} />
          </Pressable>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search husks, buyers, tips…"
            placeholderTextColor={theme.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
            onSubmitEditing={goToMarketSearch}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {draftBanner && perms.canCreateListing ? (
          <Pressable
            style={styles.draftBanner}
            onPress={() => {
              if (navigationRef.isReady()) {
                navigationRef.navigate('CreateListing');
              }
            }}
          >
            <View style={styles.draftCopy}>
              <Text style={styles.draftTitle}>Continue your draft listing</Text>
              <Text style={styles.draftSub}>Saved offline — tap to finish and publish</Text>
            </View>
            <Text style={styles.draftAction}>Open</Text>
          </Pressable>
        ) : null}
        {perms.canScanHusks ? (
          <Pressable
            style={styles.hero}
            onPress={() => navigation.navigate('Scan')}
            accessibilityRole="button"
            accessibilityLabel="Scan cocoa husks with AI"
          >
            <Image
              source={require('../../assets/images/husks.png')}
              style={styles.heroImage}
              resizeMode="cover"
            />
            <View style={styles.heroScrim} />
            <View style={styles.heroCopy}>
              <Text style={styles.heroEyebrow}>AI GRADING</Text>
              <Text style={styles.heroTitle}>Point. Scan. Sell smarter.</Text>
              <Text style={styles.heroSub}>
                Grade cocoa pod husks in seconds — moisture, quality, best use.
              </Text>
              <View style={styles.heroCta}>
                <Text style={styles.heroCtaText}>Start scan</Text>
                <Ionicons name="arrow-forward" size={moderateScale(14)} color={theme.ctaText} />
              </View>
            </View>
          </Pressable>
        ) : (
          <Pressable
            style={styles.hero}
            onPress={() => navigation.navigate('Marketplace')}
            accessibilityRole="button"
            accessibilityLabel="Open marketplace"
          >
            <Image
              source={require('../../assets/images/farmerinfarm.png')}
              style={styles.heroImage}
              resizeMode="cover"
            />
            <View style={styles.heroScrim} />
            <View style={styles.heroCopy}>
              <Text style={styles.heroEyebrow}>MARKET</Text>
              <Text style={styles.heroTitle}>{marketCopy.bannerTitle}</Text>
              <Text style={styles.heroSub}>{marketCopy.bannerSub}</Text>
              <View style={styles.heroCta}>
                <Text style={styles.heroCtaText}>{marketCopy.bannerCta}</Text>
                <Ionicons name="arrow-forward" size={moderateScale(14)} color={theme.ctaText} />
              </View>
            </View>
          </Pressable>
        )}

        <Text style={styles.sectionTitle}>Services</Text>
        <View style={styles.grid}>
          {grid.map((item) => (
            <Pressable
              key={item.key}
              style={styles.gridItem}
              onPress={item.onPress}
              accessibilityRole="button"
              accessibilityLabel={item.label}
            >
              <View style={[styles.gridIcon, { backgroundColor: item.tint }]}>
                <Ionicons name={item.icon} size={moderateScale(22)} color={theme.splash} />
              </View>
              <Text style={styles.gridLabel}>{item.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Valorization tips</Text>
          <Pressable
            onPress={() => {
              if (navigationRef.isReady()) navigationRef.navigate('Tips');
            }}
          >
            <Text style={styles.seeAll}>See all</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tipsRow}
        >
          {TIPS.map((tip) => (
            <Pressable
              key={tip.id}
              style={styles.tipCard}
              onPress={() => {
                if (navigationRef.isReady()) navigationRef.navigate('Tips');
              }}
            >
              <Image source={tip.image} style={styles.tipImage} resizeMode="cover" />
              <Text style={styles.tipTitle} numberOfLines={2}>
                {tip.title}
              </Text>
              <Text style={styles.tipBlurb} numberOfLines={2}>
                {tip.blurb}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.marketBanner}>
          <View style={styles.marketCopy}>
            <Text style={styles.marketTitle}>{marketCopy.bannerTitle}</Text>
            <Text style={styles.marketSub}>{marketCopy.bannerSub}</Text>
          </View>
          <Pressable
            style={styles.marketBtn}
            onPress={() => navigation.navigate('Marketplace')}
          >
            <Text style={styles.marketBtnText}>{marketCopy.bannerCta}</Text>
          </Pressable>
        </View>
      </ScrollView>

      <ProfileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    header: {
      backgroundColor: theme.splash,
      paddingHorizontal: scale(16),
      paddingBottom: verticalScale(14),
      borderBottomLeftRadius: moderateScale(20),
      borderBottomRightRadius: moderateScale(20),
    },
    headerTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: verticalScale(12),
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(12),
      flex: 1,
      minWidth: 0,
      paddingRight: scale(8),
    },
    logoMark: {
      width: moderateScale(46),
      height: moderateScale(46),
      borderRadius: moderateScale(23),
      backgroundColor: '#3D7A2E',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    logoAvatar: {
      width: '100%',
      height: '100%',
    },
    logoInitials: {
      color: '#FFFFFF',
      fontSize: moderateScale(15),
      fontWeight: '800',
    },
    greetingCol: {
      flex: 1,
      minWidth: 0,
      gap: verticalScale(5),
      paddingVertical: verticalScale(2),
    },
    greetingLine: {
      color: 'rgba(255,255,255,0.72)',
      fontSize: moderateScale(13),
      fontWeight: '600',
      letterSpacing: 0.2,
    },
    nameLine: {
      color: theme.splashText,
      fontSize: moderateScale(22),
      fontWeight: '800',
      letterSpacing: -0.4,
      lineHeight: moderateScale(26),
    },
    headerActions: {
      flexDirection: 'row',
      gap: scale(8),
    },
    iconBtn: {
      width: moderateScale(36),
      height: moderateScale(36),
      borderRadius: moderateScale(18),
      backgroundColor: 'rgba(255,255,255,0.12)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    notifBadge: {
      position: 'absolute',
      top: -2,
      right: -2,
      minWidth: moderateScale(16),
      height: moderateScale(16),
      borderRadius: moderateScale(8),
      backgroundColor: '#E53935',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 3,
    },
    notifBadgeText: {
      color: '#FFFFFF',
      fontSize: moderateScale(9),
      fontWeight: '800',
    },
    draftBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(10),
      backgroundColor: theme.bgElevated,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      borderRadius: moderateScale(14),
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(12),
      marginBottom: verticalScale(12),
    },
    draftCopy: { flex: 1 },
    draftTitle: {
      color: theme.text,
      fontWeight: '800',
      fontSize: moderateScale(14),
    },
    draftSub: {
      marginTop: 2,
      color: theme.textMuted,
      fontSize: moderateScale(12),
    },
    draftAction: {
      color: theme.accent,
      fontWeight: '800',
      fontSize: moderateScale(13),
    },
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(8),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(12),
      paddingHorizontal: scale(12),
      height: verticalScale(42),
    },
    searchInput: {
      flex: 1,
      fontSize: moderateScale(13),
      color: theme.text,
      paddingVertical: 0,
    },
    scroll: {
      paddingHorizontal: scale(16),
      paddingTop: verticalScale(16),
      paddingBottom: verticalScale(28),
    },
    hero: {
      height: verticalScale(168),
      borderRadius: moderateScale(18),
      overflow: 'hidden',
      marginBottom: verticalScale(14),
      backgroundColor: theme.mode === 'dark' ? theme.bgElevated : '#3d5c14',
    },
    heroImage: {
      ...StyleSheet.absoluteFillObject,
      width: '100%',
      height: '100%',
    },
    heroScrim: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(15, 28, 4, 0.55)',
    },
    heroCopy: {
      flex: 1,
      justifyContent: 'flex-end',
      padding: scale(14),
    },
    heroEyebrow: {
      color: theme.cta,
      fontSize: moderateScale(10),
      fontWeight: '800',
      letterSpacing: 1.2,
      marginBottom: verticalScale(4),
    },
    heroTitle: {
      color: theme.splashText,
      fontSize: moderateScale(20),
      fontWeight: '800',
      marginBottom: verticalScale(4),
    },
    heroSub: {
      color: 'rgba(255,255,255,0.85)',
      fontSize: moderateScale(12),
      lineHeight: moderateScale(17),
      marginBottom: verticalScale(10),
      maxWidth: '92%',
    },
    heroCta: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(6),
      backgroundColor: theme.cta,
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(7),
      borderRadius: moderateScale(20),
    },
    heroCtaText: {
      color: theme.ctaText,
      fontSize: moderateScale(12),
      fontWeight: '800',
    },
    sectionTitle: {
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '800',
      marginBottom: verticalScale(12),
    },
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: verticalScale(12),
      marginTop: verticalScale(6),
    },
    seeAll: {
      color: theme.cta,
      fontSize: moderateScale(12),
      fontWeight: '700',
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginBottom: verticalScale(8),
    },
    gridItem: {
      width: '25%',
      alignItems: 'center',
      marginBottom: verticalScale(16),
    },
    gridIcon: {
      width: moderateScale(52),
      height: moderateScale(52),
      borderRadius: moderateScale(26),
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: verticalScale(6),
    },
    gridLabel: {
      color: theme.text,
      fontSize: moderateScale(11),
      fontWeight: '600',
      textAlign: 'center',
      paddingHorizontal: scale(2),
    },
    tipsRow: {
      gap: scale(12),
      paddingBottom: verticalScale(4),
    },
    tipCard: {
      width: scale(220),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(16),
      overflow: 'hidden',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    tipImage: {
      width: '100%',
      height: verticalScale(132),
      backgroundColor: theme.inputBg,
    },
    tipTitle: {
      color: theme.text,
      fontSize: moderateScale(14),
      fontWeight: '800',
      paddingHorizontal: scale(12),
      paddingTop: verticalScale(10),
    },
    tipBlurb: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      lineHeight: moderateScale(16),
      paddingHorizontal: scale(12),
      paddingTop: verticalScale(4),
      paddingBottom: verticalScale(12),
    },
    marketBanner: {
      marginTop: verticalScale(18),
      backgroundColor: theme.splash,
      borderRadius: moderateScale(16),
      padding: scale(14),
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(10),
    },
    marketCopy: {
      flex: 1,
    },
    marketTitle: {
      color: theme.splashText,
      fontSize: moderateScale(14),
      fontWeight: '800',
      marginBottom: 4,
    },
    marketSub: {
      color: 'rgba(255,255,255,0.75)',
      fontSize: moderateScale(12),
      lineHeight: moderateScale(16),
    },
    marketBtn: {
      backgroundColor: theme.cta,
      paddingHorizontal: scale(14),
      paddingVertical: verticalScale(9),
      borderRadius: moderateScale(20),
    },
    marketBtnText: {
      color: theme.ctaText,
      fontWeight: '800',
      fontSize: moderateScale(12),
    },
  });
}
