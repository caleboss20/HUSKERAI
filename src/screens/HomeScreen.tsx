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
import type { EndBuyerCategory, UserRole } from '../types';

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

const IMG_HUSKS = require('../../assets/images/husks.png');
const IMG_BULK = require('../../assets/images/tip-bulk-bags.png');
const IMG_DRY = require('../../assets/images/tip-dry-husks.png');
const IMG_MILL = require('../../assets/images/manufacturer-plant.png');
const IMG_DRYING = require('../../assets/images/manufacturer-husk-drying.png');
const IMG_FEED = require('../../assets/images/cocoa-bag.png');
const IMG_BIOCHAR = require('../../assets/images/manufacturer-drying.png');
const IMG_BUYER = require('../../assets/images/role-end-buyer.png');
const IMG_HUSK_SPOTTED = require('../../assets/images/husk-pile-spotted.png');
const IMG_FARMER_IMPACT = require('../../assets/images/farmer-husk-impact.png');
const IMG_POD_OPEN = require('../../assets/images/husk-pod-opening.png');
const IMG_INDUSTRY = require('../../assets/images/koa-facility.png');
const IMG_HUSK_COLOR = require('../../assets/images/koa-husk-pile.png');
const IMG_COSMETICS = require('../../assets/images/industry-cosmetics.png');
const IMG_POTASH = require('../../assets/images/industry-potash.png');
const IMG_BLACK_SOAP = require('../../assets/images/industry-black-soap.png');
const IMG_BIOCHAR_HAND = require('../../assets/images/industry-biochar.png');
const IMG_POD_BREAKER = require('../../assets/images/industry-pod-breaker.png');

type IndustryCard = {
  id: string;
  title: string;
  blurb: string;
  /** Optional — add when you supply industry photos */
  image?: number;
};

/** Industries that turn farmer husks into products — farmer dashboard only */
const HUSK_INDUSTRIES: IndustryCard[] = [
  {
    id: 'cosmetics',
    title: 'Cosmetics & cleaning',
    blurb: 'MorePlex, McHan & SkinVive turn husk potash into soaps and skincare.',
    image: IMG_COSMETICS,
  },
  {
    id: 'biochar',
    title: 'Biochar & soil',
    blurb: 'Koa, Asaase Pa & ofi lock carbon and improve farm soils.',
    image: IMG_BIOCHAR_HAND,
  },
  {
    id: 'industrial',
    title: 'Industrial potash',
    blurb: 'OPC scales husks into commercial potassium carbonate.',
    image: IMG_POTASH,
  },
  {
    id: 'machinery',
    title: 'Farm machinery',
    blurb: 'Husk Technologies rents pod-breakers for clean husk supply.',
    image: IMG_POD_BREAKER,
  },
  {
    id: 'carbon',
    title: 'Carbon removal',
    blurb: 'Carboneers & atmosfair turn husks into credit-ready biochar.',
    image: IMG_BIOCHAR_HAND,
  },
  {
    id: 'soap',
    title: 'Black soap & CRIG',
    blurb:
      'Traditional Ghanaian black soap — deep-pore cleansing that helps acne and dry, cracked skin. CRIG and local brands craft it from husk potash.',
    image: IMG_BLACK_SOAP,
  },
];

function tipsForRole(
  role: UserRole,
  endBuyerCategory: EndBuyerCategory,
): { sectionTitle: string; tips: TipCard[] } {
  if (role === 'manufacturer') {
    return {
      sectionTitle: 'Processing tips',
      tips: [
        {
          id: 'm1',
          title: 'Buy dry Grade A–B lots',
          blurb: 'Lower moisture husks mill cleaner and store longer.',
          image: IMG_DRYING,
        },
        {
          id: 'm2',
          title: 'Match feed or biochar lines',
          blurb: 'Grade and moisture decide feed mash vs biochar yield.',
          image: IMG_MILL,
        },
        {
          id: 'm3',
          title: 'List finished bags clearly',
          blurb: 'End buyers search by product type — name poultry, pig, or biochar.',
          image: IMG_FEED,
        },
      ],
    };
  }

  if (role === 'end_buyer') {
    switch (endBuyerCategory) {
      case 'poultry_farmer':
        return {
          sectionTitle: 'For poultry farms',
          tips: [
            {
              id: 'e1',
              title: 'Ask for poultry mash',
              blurb: 'Look for husk-based poultry feed labeled for layers or broilers.',
              image: IMG_FEED,
            },
            {
              id: 'e2',
              title: 'Check moisture & ash',
              blurb: 'Drier, cleaner bags keep birds healthier and reduce waste.',
              image: IMG_DRY,
            },
            {
              id: 'e3',
              title: 'Plan steady weekly bags',
              blurb: 'Message mills early so supply matches your flock schedule.',
              image: IMG_BUYER,
            },
          ],
        };
      case 'pig_rearer':
        return {
          sectionTitle: 'For pig rearers',
          tips: [
            {
              id: 'e1',
              title: 'Choose pig concentrate',
              blurb: 'Fermented or dry husk feed works best for growing herds.',
              image: IMG_FEED,
            },
            {
              id: 'e2',
              title: 'Buy bulk when you can',
              blurb: 'Mills often discount larger bag counts for regular buyers.',
              image: IMG_BULK,
            },
            {
              id: 'e3',
              title: 'Confirm delivery windows',
              blurb: 'Agree pickup or drop-off so feed never runs out mid-cycle.',
              image: IMG_BUYER,
            },
          ],
        };
      case 'goat_sheep_rearer':
        return {
          sectionTitle: 'For small stock',
          tips: [
            {
              id: 'e1',
              title: 'Pick ruminant-ready mix',
              blurb: 'Ask mills for goat/sheep husk blends, not poultry mash.',
              image: IMG_FEED,
            },
            {
              id: 'e2',
              title: 'Use dry fiber for paddocks',
              blurb: 'Dried husk roughage helps when pasture is thin.',
              image: IMG_DRY,
            },
            {
              id: 'e3',
              title: 'Compare nearby mills',
              blurb: 'Nearby listings cut transport cost for frequent top-ups.',
              image: IMG_BUYER,
            },
          ],
        };
      case 'fish_farmer':
        return {
          sectionTitle: 'For fish farms',
          tips: [
            {
              id: 'e1',
              title: 'Ask for aqua feed blends',
              blurb: 'Fine, low-ash husk products protect pond water quality.',
              image: IMG_FEED,
            },
            {
              id: 'e2',
              title: 'Prefer clean processed lots',
              blurb: 'Avoid dusty bags that cloud water or clog systems.',
              image: IMG_MILL,
            },
            {
              id: 'e3',
              title: 'Lock in regular supply',
              blurb: 'Message manufacturers before stocking peaks.',
              image: IMG_BUYER,
            },
          ],
        };
      case 'crop_gardener':
        return {
          sectionTitle: 'For crop growers',
          tips: [
            {
              id: 'e1',
              title: 'Buy biochar by the bag',
              blurb: 'Husk biochar improves soil moisture and nutrient hold.',
              image: IMG_BIOCHAR,
            },
            {
              id: 'e2',
              title: 'Mix compost with husks',
              blurb: 'Ask mills for compost blends ready for beds and mulch.',
              image: IMG_HUSKS,
            },
            {
              id: 'e3',
              title: 'Store bags dry',
              blurb: 'Keep biochar and compost off wet floors before spreading.',
              image: IMG_DRY,
            },
          ],
        };
      default:
        return {
          sectionTitle: 'Buying tips',
          tips: [
            {
              id: 'e1',
              title: 'Match product to your use',
              blurb: 'Feed, biochar, and concentrates serve different jobs — filter by type.',
              image: IMG_FEED,
            },
            {
              id: 'e2',
              title: 'Compare mill ratings',
              blurb: 'Verified manufacturers with clear prices are safer first buys.',
              image: IMG_MILL,
            },
            {
              id: 'e3',
              title: 'Message before you order',
              blurb: 'Confirm grade, bags, and delivery so nothing surprises you.',
              image: IMG_BUYER,
            },
          ],
        };
    }
  }

  // farmer (default)
  return {
    sectionTitle: 'Valorization tips',
    tips: [
      {
        id: '1',
        title: 'Sell Grade A fresh for feed',
        blurb: 'Feed mills pay more for fresh, high-quality Grade A husks.',
        image: IMG_HUSK_COLOR,
      },
      {
        id: '2',
        title: 'Scan before you sell',
        blurb: 'AI grades quality so you can price with confidence.',
        image: IMG_POD_OPEN,
      },
      {
        id: '3',
        title: 'Buyers need volume',
        blurb: 'Manufacturers pay more for bulk lots from several farms.',
        image: IMG_FARMER_IMPACT,
      },
      {
        id: '4',
        title: 'Keep husks clean & sorted',
        blurb: 'Separate wet or spotted pods so mills can pay Grade A rates.',
        image: IMG_HUSK_SPOTTED,
      },
    ],
  };
}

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

  // useFocusEffect(
  //   useCallback(() => {
  //     void getUnreadNotifCount().then(setNotifCount);
  //     void loadListingDraft().then((d) => setDraftBanner(Boolean(d?.title || d?.imageUri)));
  //   }, []),
  // );

  const goToMarketSearch = () => {
    const q = searchQuery.trim();
    navigation.navigate('Marketplace', q ? { q } : undefined);
  };

  const endBuyer = getEndBuyerCategory(endBuyerCategory);
  const perms = getRolePermissions(userRole, endBuyerCategory);
  const marketCopy = marketCopyForRole(userRole, endBuyer?.title);
  const tipPack = useMemo(
    () => tipsForRole(userRole, endBuyerCategory),
    [userRole, endBuyerCategory],
  );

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
    {
      key: 'sell',
      label: marketCopy.sellLabel,
      icon: 'pricetag',
      tint: '#FFF3D6',
      onPress: () => navigation.navigate('Marketplace'),
    },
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
      onPress: () => goToChat(),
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

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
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
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={moderateScale(20)}
                  color={theme.splashText}
                />
              </Pressable>
              <Pressable
                style={styles.iconBtn}
                onPress={() => {
                  if (navigationRef.isReady()) navigationRef.navigate('Notifications');
                }}
                accessibilityLabel="Notifications"
              >
                <Ionicons
                  name="notifications-outline"
                  size={moderateScale(20)}
                  color={theme.splashText}
                />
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

        <View style={styles.scrollBody}>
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
              source={require('../../assets/images/farmer-husk-impact.png')}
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
              source={require('../../assets/images/farmer-husk-impact.png')}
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
          <Text style={styles.sectionTitle}>{tipPack.sectionTitle}</Text>
          <Pressable onPress={() => goToChat()}>
            <Text style={styles.seeAll}>See all</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tipsRow}
        >
          {tipPack.tips.map((tip) => (
            <Pressable
              key={tip.id}
              style={styles.tipCard}
              onPress={() => goToChat()}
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

        {userRole === 'farmer' ? (
          <>
            <View style={[styles.sectionRow, styles.industrySection]}>
              <Text style={styles.sectionTitle}>Industries using husks</Text>
              <Pressable onPress={() => goToChat()}>
                <Text style={styles.seeAll}>Ask AI</Text>
              </Pressable>
            </View>
            <Text style={styles.industryIntro}>
              Real Ghana companies buy cocoa pod husks for biochar, potash cosmetics,
              soap, carbon credits, and farm machinery — not waste.
            </Text>

            <Pressable style={styles.industryHero} onPress={() => goToChat()}>
              <Image
                source={IMG_INDUSTRY}
                style={styles.industryHeroImage}
                resizeMode="cover"
              />
              <View style={styles.industryHeroScrim} />
              <View style={styles.industryHeroCopy}>
                <Text style={styles.industryHeroEyebrow}>KOA IMPACT</Text>
                <Text style={styles.industryHeroTitle}>
                  Ghana plants turning husks into value
                </Text>
                <Text style={styles.industryHeroSub}>
                  Companies like Koa upcycle cocoa waste into biochar and more.
                </Text>
              </View>
            </Pressable>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.industryRow}
              style={styles.industryRowWrap}
            >
              {HUSK_INDUSTRIES.map((item) => (
                <Pressable
                  key={item.id}
                  style={styles.industryCard}
                  onPress={() => goToChat()}
                >
                  <View style={styles.industryMedia}>
                    {item.image ? (
                      <Image
                        source={item.image}
                        style={styles.industryMediaImage}
                        resizeMode="cover"
                      />
                    ) : null}
                  </View>
                  <View style={styles.industryBody}>
                    <Text style={styles.industryTitle}>{item.title}</Text>
                    <Text style={styles.industryBlurb} numberOfLines={3}>
                      {item.blurb}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </>
        ) : null}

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
      marginBottom: verticalScale(4),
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
      paddingBottom: verticalScale(28),
    },
    scrollBody: {
      paddingHorizontal: scale(16),
      paddingTop: verticalScale(16),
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
    industryIntro: {
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      lineHeight: moderateScale(20),
      marginTop: verticalScale(2),
      marginBottom: verticalScale(18),
    },
    industrySection: {
      marginTop: verticalScale(18),
    },
    industryHero: {
      height: verticalScale(148),
      borderRadius: moderateScale(16),
      overflow: 'hidden',
      marginBottom: 0,
      backgroundColor: theme.bgElevated,
    },
    industryHeroImage: {
      ...StyleSheet.absoluteFillObject,
      width: '100%',
      height: '100%',
    },
    industryHeroScrim: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(10, 16, 4, 0.58)',
    },
    industryHeroCopy: {
      flex: 1,
      justifyContent: 'flex-end',
      padding: scale(16),
    },
    industryHeroEyebrow: {
      color: theme.cta,
      fontSize: moderateScale(10),
      fontWeight: '700',
      letterSpacing: 1.1,
      marginBottom: verticalScale(6),
    },
    industryHeroTitle: {
      color: '#FFFFFF',
      fontSize: moderateScale(17),
      fontWeight: '700',
      marginBottom: verticalScale(6),
      lineHeight: moderateScale(22),
    },
    industryHeroSub: {
      color: 'rgba(255,255,255,0.82)',
      fontSize: moderateScale(13),
      lineHeight: moderateScale(18),
    },
    industryRowWrap: {
      marginTop: verticalScale(28),
    },
    industryRow: {
      gap: scale(18),
      paddingTop: verticalScale(10),
      paddingBottom: verticalScale(12),
      paddingRight: scale(12),
    },
    industryCard: {
      width: scale(248),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(18),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      overflow: 'hidden',
    },
    industryMedia: {
      height: verticalScale(140),
      backgroundColor: theme.bgMuted,
    },
    industryMediaImage: {
      width: '100%',
      height: '100%',
    },
    industryBody: {
      paddingHorizontal: scale(18),
      paddingTop: verticalScale(18),
      paddingBottom: verticalScale(20),
      gap: verticalScale(10),
    },
    industryTitle: {
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '700',
      letterSpacing: -0.2,
    },
    industryBlurb: {
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      lineHeight: moderateScale(20),
      fontWeight: '400',
    },
    marketBanner: {
      marginTop: verticalScale(28),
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
