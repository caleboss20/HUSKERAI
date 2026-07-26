import { useCallback, useEffect, useMemo, useState } from 'react';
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
import {
  useFocusEffect,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { AppSheetModal } from '../components/AppSheetModal';
import { useApp } from '../context/AppContext';
import {
  applyMarketFilters,
  getListingsForRole,
  listingImageSource,
  markListingSold,
  type Buyer,
  type Listing,
  type MarketFilters,
} from '../data/marketplace';
import { getEndBuyerCategory } from '../data/endBuyerCategories';
import { getRolePermissions } from '../data/rolePermissions';
import { navigationRef } from '../navigation/MainStackNavigator';
import type { TabParamList } from '../navigation/types';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { UserRole } from '../types';
import { openPhone, openWhatsApp } from '../utils/contact';

type TabDef = { key: string; label: string };

const FILTER_REGIONS = [
  'Ashanti',
  'Greater Accra',
  'Western',
  'Central',
  'Volta',
  'Eastern',
] as const;
const FILTER_GRADES = ['A', 'B', 'C'] as const;
const FILTER_MAX_PRICES = [40, 50, 80] as const;

const EMPTY_FILTERS: MarketFilters = {
  region: '',
  grade: '',
  maxPrice: null,
  verifiedOnly: false,
};

function tabsForRole(role: UserRole): TabDef[] {
  if (role === 'manufacturer') {
    return [
      { key: 'supply', label: 'Farmers selling' },
      { key: 'mine', label: 'My products' },
    ];
  }
  if (role === 'end_buyer') {
    return [
      { key: 'all', label: 'Mills selling' },
      { key: 'nearby', label: 'Nearby' },
    ];
  }
  // farmer
  return [
    { key: 'all', label: 'Companies buying' },
    { key: 'nearby', label: 'Nearby' },
    { key: 'mine', label: 'My husk listings' },
  ];
}

function titleForRole(
  role: UserRole,
  endBuyerLabel?: string,
): { title: string; sub: string } {
  if (role === 'manufacturer') {
    return {
      title: 'Buy husks',
      sub: 'Farmers listing cocoa husks for your plant',
    };
  }
  if (role === 'end_buyer') {
    return {
      title: endBuyerLabel ? `For ${endBuyerLabel}` : 'Buy from mills',
      sub: 'Manufacturers selling feed, biochar, and husk products',
    };
  }
  return {
    title: 'Husk buyers',
    sub: 'Biochar, potash cosmetics, soap brands & industrial buyers',
  };
}

function isBuyer(item: Listing | Buyer): item is Buyer {
  return 'offerGhs' in item && 'hours' in item;
}

function filtersActive(filters: MarketFilters): boolean {
  return Boolean(
    filters.region ||
      filters.grade ||
      filters.maxPrice != null ||
      filters.verifiedOnly,
  );
}

export function MarketplaceScreen() {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const route = useRoute<RouteProp<TabParamList, 'Marketplace'>>();
  const { userRole, endBuyerCategory } = useApp();
  const role = userRole ?? 'farmer';
  const perms = getRolePermissions(role, endBuyerCategory);
  const endBuyer = getEndBuyerCategory(endBuyerCategory);
  const tabs = useMemo(() => tabsForRole(role), [role]);
  const [tab, setTab] = useState(tabs[0]?.key ?? 'all');
  const [tick, setTick] = useState(0);
  const [searchQuery, setSearchQuery] = useState(route.params?.q ?? '');
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [filters, setFilters] = useState<MarketFilters>(EMPTY_FILTERS);

  useEffect(() => {
    if (route.params?.q != null) {
      setSearchQuery(route.params.q);
    }
  }, [route.params?.q]);

  useEffect(() => {
    const wanted = route.params?.tab;
    if (!wanted) return;
    const nextTabs = tabsForRole(role);
    if (nextTabs.some((t) => t.key === wanted)) {
      setTab(wanted);
    }
  }, [route.params?.tab, role]);

  useFocusEffect(
    useCallback(() => {
      setTick((t) => t + 1);
      const nextTabs = tabsForRole(role);
      const wanted = route.params?.tab;
      if (wanted && nextTabs.some((t) => t.key === wanted)) {
        setTab(wanted);
      } else if (!nextTabs.some((t) => t.key === tab)) {
        setTab(nextTabs[0]?.key ?? 'all');
      }
    }, [role, tab, route.params?.tab]),
  );

  const header = useMemo(() => {
    if (role === 'manufacturer' && tab === 'mine') {
      return {
        title: 'My products',
        sub: 'Feed & biochar you sell to poultry and other buyers',
      };
    }
    if (role === 'farmer' && tab === 'mine') {
      return {
        title: 'My husk listings',
        sub: 'Visible to manufacturers looking to buy',
      };
    }
    return titleForRole(role, endBuyer?.title);
  }, [role, tab, endBuyer?.title]);

  const items = useMemo(
    () => getListingsForRole(role, tab, endBuyerCategory),
    // tick refreshes after CreateListing
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [role, tab, tick, endBuyerCategory],
  );

  const filteredItems = useMemo(
    () =>
      applyMarketFilters(items as (Listing | Buyer)[], {
        ...filters,
        query: searchQuery,
      }),
    [items, filters, searchQuery],
  );

  const openBuyer = (buyerId: string) => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('BuyerDetail', { buyerId });
    }
  };

  const openListing = (listingId: string) => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('ListingDetail', { listingId });
    }
  };

  const openPurchase = (listingId: string) => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('ConfirmPurchase', { listingId });
    }
  };

  const openOrders = () => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('MyOrders');
    }
  };

  const openCreate = () => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('CreateListing');
    }
  };

  const primaryCtaForListing = (_listing: Listing) => {
    if (role === 'manufacturer' && tab === 'mine') {
      return null;
    }
    if (tab === 'mine') {
      return null;
    }
    if (!perms.canBuyHusks && !perms.canBuyProcessed) {
      return null;
    }
    return { label: 'Buy now', onPress: () => openPurchase(_listing.id) };
  };

  const showListCta = perms.canCreateListing;

  return (
    <View style={styles.root}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={[styles.top, { paddingTop: insets.top + verticalScale(8) }]}>
        <View style={styles.titleRow}>
          <View style={styles.titleCopy}>
            <Text style={styles.screenTitle}>{header.title}</Text>
            <Text style={styles.screenSub}>{header.sub}</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              style={styles.iconBtn}
              onPress={openOrders}
              accessibilityLabel="My orders"
            >
              <Ionicons name="receipt-outline" size={moderateScale(18)} color={theme.text} />
            </Pressable>
            {showListCta ? (
              <Pressable
                style={styles.iconBtn}
                onPress={openCreate}
                accessibilityLabel="Create listing"
              >
                <Ionicons name="add" size={moderateScale(20)} color={theme.text} />
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.tabsRow}>
          {tabs.map((item) => {
            const active = tab === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setTab(item.key)}
                style={styles.tabBtn}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                  {item.label}
                </Text>
                {active ? <View style={styles.tabUnderline} /> : null}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchWrap}>
            <Ionicons name="search" size={moderateScale(16)} color={theme.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search listings…"
              placeholderTextColor={theme.textMuted}
              style={styles.searchInput}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
          </View>
          <Pressable
            style={[styles.filterBtn, filtersActive(filters) && styles.filterBtnActive]}
            onPress={() => setFiltersVisible(true)}
            accessibilityLabel="Open filters"
          >
            <Ionicons
              name="options-outline"
              size={moderateScale(18)}
              color={filtersActive(filters) ? theme.ctaText : theme.text}
            />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.list,
          { paddingBottom: insets.bottom + verticalScale(100) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {filteredItems.map((item) => {
          if (isBuyer(item)) {
            return (
              <View key={item.id} style={styles.card}>
                <Pressable onPress={() => openBuyer(item.id)}>
                  <View style={styles.imageWrap}>
                    <Image
                      source={item.image}
                      style={styles.heroImage}
                      resizeMode="cover"
                    />
                    <View style={styles.companyBadge}>
                      <Text style={styles.companyBadgeText}>Company</Text>
                    </View>
                    <View style={styles.ratingBadge}>
                      <Ionicons name="star" size={moderateScale(12)} color="#F5B301" />
                      <Text style={styles.ratingText}>{item.rating.toFixed(1)}</Text>
                    </View>
                    <View style={styles.locOverlay}>
                      <Ionicons name="location" size={moderateScale(12)} color="#FFFFFF" />
                      <Text style={styles.locText} numberOfLines={1}>
                        {item.location}
                      </Text>
                      {item.verified ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={moderateScale(14)}
                          color={theme.cta}
                        />
                      ) : null}
                    </View>
                  </View>
                </Pressable>

                <View style={styles.cardBody}>
                  <Text style={styles.companyName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.focusLine} numberOfLines={1}>
                    {item.categories
                      .slice(0, 3)
                      .map((cat) => cat.label)
                      .join('  ·  ')}
                  </Text>

                  <View style={styles.priceRow}>
                    <Text style={styles.priceLabel}>Buying at</Text>
                    <Text style={styles.marketRate}>{item.marketRate}</Text>
                    <Text style={styles.offerPrice}>{item.offer}</Text>
                    <Text style={styles.unitText}>({item.unit})</Text>
                  </View>

                  <View style={styles.actionsRow}>
                    <Pressable
                      style={[styles.actionBtn, styles.actionBtnSecondary]}
                      onPress={() => {
                        if (navigationRef.isReady()) {
                          navigationRef.navigate('CompanyChat', { buyerId: item.id });
                        }
                      }}
                      accessibilityLabel={`Message ${item.name}`}
                    >
                      <Text style={[styles.actionBtnText, styles.actionBtnTextSecondary]}>
                        Message
                      </Text>
                    </Pressable>
                    {perms.canSellHusks ? (
                      <Pressable
                        style={[styles.actionBtn, styles.actionBtnPrimary]}
                        onPress={() => {
                          if (navigationRef.isReady()) {
                            navigationRef.navigate('ConfirmSale', {
                              buyerId: item.id,
                            });
                          }
                        }}
                        accessibilityLabel={`Sell to ${item.name}`}
                      >
                        <Text style={[styles.actionBtnText, styles.actionBtnTextPrimary]}>
                          Sell
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  <Pressable
                    style={styles.viewProfileLink}
                    onPress={() => openBuyer(item.id)}
                    accessibilityLabel={`View profile for ${item.name}`}
                    hitSlop={8}
                  >
                    <Text style={styles.viewProfileText}>View profile</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={moderateScale(16)}
                      color={theme.accent}
                    />
                  </Pressable>
                </View>
              </View>
            );
          }

          const listing = item as Listing;
          const primary = primaryCtaForListing(listing);
          const sold = (listing.status ?? 'active') === 'sold';
          const phone = listing.phone?.trim();
          const whatsapp = (listing.whatsapp || listing.phone)?.trim();

          return (
            <View key={listing.id} style={styles.card}>
              <Pressable onPress={() => openListing(listing.id)}>
                <View style={styles.imageWrap}>
                  <Image
                    source={listingImageSource(listing)}
                    style={styles.heroImage}
                    resizeMode="cover"
                  />
                  {sold ? (
                    <View style={styles.soldBadge}>
                      <Text style={styles.soldText}>Sold</Text>
                    </View>
                  ) : null}
                  <View style={styles.ratingBadge}>
                    <Ionicons name="star" size={moderateScale(12)} color="#F5B301" />
                    <Text style={styles.ratingText}>{listing.rating.toFixed(1)}</Text>
                  </View>
                  <View style={styles.locOverlay}>
                    <Ionicons name="location" size={moderateScale(12)} color="#FFFFFF" />
                    <Text style={styles.locText} numberOfLines={1}>
                      {listing.sellerName}, {listing.location}
                    </Text>
                    {listing.verified ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={moderateScale(14)}
                        color={theme.cta}
                      />
                    ) : null}
                  </View>
                </View>
              </Pressable>

              <View style={styles.cardBody}>
                <View style={styles.cardTitleRow}>
                  <Pressable
                    style={styles.cardTitlePress}
                    onPress={() => openListing(listing.id)}
                  >
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {listing.title}
                    </Text>
                  </Pressable>
                  {listing.mine && !sold && tab !== 'mine' ? (
                    <View style={styles.minePill}>
                      <Text style={styles.mineText}>Yours</Text>
                    </View>
                  ) : null}
                  {sold ? (
                    <View style={styles.soldPill}>
                      <Text style={styles.soldPillText}>Sold</Text>
                    </View>
                  ) : null}
                </View>

                <Text style={styles.productType}>
                  {listing.productType}
                  {listing.grade ? ` · Grade ${listing.grade}` : ''}
                  {listing.quantityBags
                    ? ` · ${listing.quantityBags} bag${listing.quantityBags === 1 ? '' : 's'}`
                    : ''}
                </Text>

                <View style={styles.priceRow}>
                  <Text style={styles.marketRate}>GHS {listing.marketRateGhs}</Text>
                  <Text style={styles.offerPrice}>GHS {listing.priceGhs}</Text>
                  <Text style={styles.unitText}>({listing.unit})</Text>
                  {listing.aiPriced ? (
                    <Text style={styles.aiPill}>AI</Text>
                  ) : null}
                </View>

                {tab === 'mine' ? (
                  sold ? (
                    <Text style={styles.mineHint}>Sold — hidden from other buyers.</Text>
                  ) : (
                    <View style={styles.actionsRow}>
                      <Pressable
                        style={styles.secondaryBtn}
                        onPress={() => {
                          if (navigationRef.isReady()) {
                            navigationRef.navigate('CreateListing', {
                              listingId: listing.id,
                            });
                          }
                        }}
                      >
                        <Text style={styles.secondaryBtnText}>Edit</Text>
                      </Pressable>
                      <Pressable
                        style={styles.secondaryBtn}
                        onPress={() => {
                          markListingSold(listing.id);
                          setTick((t) => t + 1);
                        }}
                      >
                        <Text style={styles.secondaryBtnText}>Mark sold</Text>
                      </Pressable>
                      <Pressable
                        style={styles.primaryBtn}
                        onPress={() => openListing(listing.id)}
                      >
                        <Text style={styles.primaryBtnText}>Manage</Text>
                      </Pressable>
                    </View>
                  )
                ) : primary ? (
                  <View style={styles.actionsRow}>
                    {phone || whatsapp ? (
                      <>
                        {phone ? (
                          <Pressable
                            style={styles.secondaryBtn}
                            onPress={() => openPhone(phone)}
                            accessibilityLabel={`Call ${listing.sellerName}`}
                          >
                            <Text style={styles.secondaryBtnText}>Call</Text>
                          </Pressable>
                        ) : null}
                        {whatsapp ? (
                          <Pressable
                            style={styles.secondaryBtn}
                            onPress={() =>
                              openWhatsApp(
                                whatsapp,
                                `Hello ${listing.sellerName}, I saw your "${listing.title}" on HuskerAI.`,
                              )
                            }
                            accessibilityLabel={`WhatsApp ${listing.sellerName}`}
                          >
                            <Text style={styles.secondaryBtnText}>WhatsApp</Text>
                          </Pressable>
                        ) : null}
                      </>
                    ) : listing.sellerId.startsWith('m') ? (
                      <Pressable
                        style={styles.secondaryBtn}
                        onPress={() => {
                          if (navigationRef.isReady()) {
                            navigationRef.navigate('CompanyChat', {
                              buyerId: listing.sellerId,
                            });
                          }
                        }}
                      >
                        <Text style={styles.secondaryBtnText}>Message</Text>
                      </Pressable>
                    ) : (
                      <Text style={styles.mineHint}>No phone on this listing yet.</Text>
                    )}
                    <Pressable
                      style={styles.primaryBtn}
                      onPress={primary.onPress}
                      accessibilityLabel={primary.label}
                    >
                      <Text style={styles.primaryBtnText}>{primary.label}</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Text style={styles.mineHint}>
                    {listing.kind === 'raw_husk'
                      ? 'Visible to manufacturers in Husk supply.'
                      : 'Visible to end buyers in the market.'}
                  </Text>
                )}
              </View>
            </View>
          );
        })}

        {filteredItems.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {tab === 'mine'
                ? role === 'farmer'
                  ? 'No husk listings yet'
                  : 'No products listed yet'
                : role === 'farmer'
                  ? 'No manufacturers nearby'
                  : role === 'manufacturer'
                    ? 'No farmer husk listings yet'
                    : 'No mill products yet'}
            </Text>
            <Text style={styles.emptySub}>
              {tab === 'mine'
                ? role === 'farmer'
                  ? 'Tap + to list your cocoa husks so manufacturers can buy.'
                  : 'Tap + to list feed or biochar for poultry and other buyers.'
                : role === 'farmer'
                  ? 'Check back soon — mills that buy husks will show here.'
                  : role === 'manufacturer'
                    ? 'When farmers publish husk photos, they appear here for you to buy.'
                    : 'When manufacturers list feed or biochar, they appear here.'}
            </Text>
            {tab === 'mine' ? (
              <Pressable style={styles.emptyCta} onPress={openCreate}>
                <Text style={styles.emptyCtaText}>
                  {role === 'farmer' ? 'List husks' : 'List product'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <AppSheetModal
        visible={filtersVisible}
        title="Filter market"
        message="Narrow by region, grade, price, or verified sellers."
        confirmLabel="Apply"
        onConfirm={() => setFiltersVisible(false)}
        onClose={() => setFiltersVisible(false)}
      >
        <Text style={styles.filterSection}>Region</Text>
        <View style={styles.chipRow}>
          {FILTER_REGIONS.map((region) => {
            const active = filters.region === region;
            return (
              <Pressable
                key={region}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() =>
                  setFilters((prev) => ({
                    ...prev,
                    region: active ? '' : region,
                  }))
                }
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {region}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.filterSection}>Grade</Text>
        <View style={styles.chipRow}>
          {FILTER_GRADES.map((grade) => {
            const active = filters.grade === grade;
            return (
              <Pressable
                key={grade}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() =>
                  setFilters((prev) => ({
                    ...prev,
                    grade: active ? '' : grade,
                  }))
                }
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  Grade {grade}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.filterSection}>Max price (GHS)</Text>
        <View style={styles.chipRow}>
          {FILTER_MAX_PRICES.map((price) => {
            const active = filters.maxPrice === price;
            return (
              <Pressable
                key={price}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() =>
                  setFilters((prev) => ({
                    ...prev,
                    maxPrice: active ? null : price,
                  }))
                }
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  ≤ {price}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          style={styles.toggleRow}
          onPress={() =>
            setFilters((prev) => ({
              ...prev,
              verifiedOnly: !prev.verifiedOnly,
            }))
          }
        >
          <Text style={styles.toggleLabel}>Verified only</Text>
          <View
            style={[
              styles.toggleTrack,
              filters.verifiedOnly && styles.toggleTrackOn,
            ]}
          >
            <View
              style={[
                styles.toggleThumb,
                filters.verifiedOnly && styles.toggleThumbOn,
              ]}
            />
          </View>
        </Pressable>

        {filtersActive(filters) ? (
          <Pressable
            style={styles.clearFilters}
            onPress={() => setFilters(EMPTY_FILTERS)}
          >
            <Text style={styles.clearFiltersText}>Clear filters</Text>
          </Pressable>
        ) : null}
      </AppSheetModal>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    top: {
      paddingHorizontal: scale(20),
      paddingBottom: verticalScale(4),
      backgroundColor: theme.bg,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: scale(10),
    },
    titleCopy: {
      flex: 1,
    },
    headerActions: {
      flexDirection: 'row',
      gap: scale(8),
      paddingTop: verticalScale(4),
    },
    iconBtn: {
      width: moderateScale(36),
      height: moderateScale(36),
      borderRadius: moderateScale(18),
      backgroundColor: theme.bgMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    screenTitle: {
      color: theme.text,
      fontSize: moderateScale(26),
      fontWeight: '800',
      letterSpacing: -0.4,
    },
    screenSub: {
      marginTop: verticalScale(4),
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      fontWeight: '500',
    },
    tabsRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      marginTop: verticalScale(18),
      gap: scale(18),
      flexWrap: 'wrap',
    },
    tabBtn: {
      paddingBottom: verticalScale(10),
    },
    tabLabel: {
      color: theme.textMuted,
      fontSize: moderateScale(14),
      fontWeight: '600',
    },
    tabLabelActive: {
      color: theme.accent,
      fontWeight: '700',
    },
    tabUnderline: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: 3,
      borderRadius: 2,
      backgroundColor: theme.accent,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(8),
      marginTop: verticalScale(12),
      marginBottom: verticalScale(8),
    },
    searchWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(8),
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(12),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      paddingHorizontal: scale(12),
      height: verticalScale(42),
    },
    searchInput: {
      flex: 1,
      fontSize: moderateScale(13),
      color: theme.text,
      paddingVertical: 0,
    },
    filterBtn: {
      width: moderateScale(42),
      height: moderateScale(42),
      borderRadius: moderateScale(12),
      backgroundColor: theme.bgElevated,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterBtnActive: {
      backgroundColor: theme.cta,
      borderColor: theme.cta,
    },
    list: {
      paddingHorizontal: scale(20),
      paddingTop: verticalScale(18),
      paddingBottom: verticalScale(28),
      gap: verticalScale(22),
    },
    card: {
      backgroundColor: theme.bgElevated,
      borderRadius: moderateScale(22),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      overflow: 'hidden',
      marginHorizontal: scale(2),
    },
    imageWrap: {
      height: verticalScale(176),
      backgroundColor: theme.inputBg,
    },
    heroImage: {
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
    ratingText: {
      color: theme.text,
      fontSize: moderateScale(12),
      fontWeight: '700',
    },
    soldBadge: {
      position: 'absolute',
      top: verticalScale(12),
      left: scale(12),
      backgroundColor: theme.danger,
      borderRadius: moderateScale(8),
      paddingHorizontal: scale(8),
      paddingVertical: verticalScale(4),
      zIndex: 1,
    },
    soldText: {
      color: '#FFFFFF',
      fontSize: moderateScale(11),
      fontWeight: '800',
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
    cardBody: {
      paddingHorizontal: scale(18),
      paddingTop: verticalScale(16),
      paddingBottom: verticalScale(16),
      gap: verticalScale(4),
    },
    companyBadge: {
      position: 'absolute',
      top: verticalScale(12),
      left: scale(12),
      backgroundColor: 'rgba(15,28,4,0.75)',
      borderRadius: moderateScale(999),
      paddingHorizontal: scale(10),
      paddingVertical: verticalScale(4),
    },
    companyBadgeText: {
      color: '#FFFFFF',
      fontSize: moderateScale(10),
      fontWeight: '800',
      letterSpacing: 0.4,
    },
    companyName: {
      color: theme.accent,
      fontSize: moderateScale(12),
      fontWeight: '800',
      marginBottom: verticalScale(6),
      letterSpacing: 0.2,
    },
    cardTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(10),
      marginBottom: verticalScale(8),
    },
    cardTitlePress: {
      flex: 1,
    },
    cardTitle: {
      color: theme.text,
      fontSize: moderateScale(15),
      fontWeight: '800',
      marginBottom: verticalScale(6),
      lineHeight: moderateScale(20),
    },
    focusLine: {
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      fontWeight: '500',
      letterSpacing: 0.15,
      marginBottom: verticalScale(14),
    },
    viewBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(2),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.cta,
      borderRadius: moderateScale(8),
      paddingHorizontal: scale(8),
      paddingVertical: verticalScale(5),
    },
    viewBtnText: {
      color: theme.accent,
      fontSize: moderateScale(11),
      fontWeight: '700',
    },
    viewOutlineBtn: {
      height: verticalScale(44),
      paddingHorizontal: scale(12),
      borderRadius: moderateScale(12),
      borderWidth: 1.5,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.bgElevated,
    },
    viewOutlineText: {
      color: theme.text,
      fontSize: moderateScale(13),
      fontWeight: '700',
    },
    minePill: {
      backgroundColor: theme.successSoft,
      borderRadius: moderateScale(8),
      paddingHorizontal: scale(8),
      paddingVertical: verticalScale(4),
    },
    mineText: {
      color: theme.accent,
      fontSize: moderateScale(11),
      fontWeight: '700',
    },
    soldPill: {
      backgroundColor: theme.mode === 'dark' ? '#3A1515' : '#FEE2E2',
      borderRadius: moderateScale(8),
      paddingHorizontal: scale(8),
      paddingVertical: verticalScale(4),
    },
    soldPillText: {
      color: theme.danger,
      fontSize: moderateScale(11),
      fontWeight: '700',
    },
    productType: {
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      fontWeight: '500',
      marginBottom: verticalScale(8),
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      flexWrap: 'wrap',
      gap: scale(6),
      marginBottom: verticalScale(20),
    },
    priceLabel: {
      color: theme.textMuted,
      fontSize: moderateScale(11),
      fontWeight: '600',
      marginRight: scale(2),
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
    aiPill: {
      marginLeft: scale(4),
      color: theme.accent,
      fontSize: moderateScale(10),
      fontWeight: '800',
      letterSpacing: 0.4,
    },
    actionsRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: scale(10),
      marginTop: verticalScale(2),
      marginBottom: verticalScale(2),
    },
    actionBtn: {
      flex: 1,
      height: verticalScale(40),
      borderRadius: moderateScale(10),
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: scale(10),
    },
    actionBtnSecondary: {
      borderColor: theme.border,
      backgroundColor: theme.bgElevated,
    },
    actionBtnPrimary: {
      borderColor: theme.cta,
      backgroundColor: theme.cta,
    },
    actionBtnText: {
      fontSize: moderateScale(13),
      fontWeight: '700',
      letterSpacing: 0.1,
    },
    actionBtnTextSecondary: {
      color: theme.text,
    },
    actionBtnTextPrimary: {
      color: theme.ctaText,
    },
    secondaryBtn: {
      flex: 1,
      height: verticalScale(40),
      borderRadius: moderateScale(10),
      borderWidth: 1.5,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.bgElevated,
    },
    secondaryBtnText: {
      color: theme.text,
      fontSize: moderateScale(13),
      fontWeight: '700',
    },
    primaryBtn: {
      flex: 1,
      height: verticalScale(40),
      borderRadius: moderateScale(10),
      borderWidth: 1.5,
      borderColor: theme.cta,
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnText: {
      color: theme.ctaText,
      fontSize: moderateScale(13),
      fontWeight: '700',
    },
    viewProfileLink: {
      alignSelf: 'flex-end',
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(4),
      marginTop: verticalScale(12),
      paddingVertical: verticalScale(4),
      paddingLeft: scale(12),
    },
    viewProfileText: {
      color: theme.accent,
      fontSize: moderateScale(14),
      fontWeight: '600',
    },
    mineHint: {
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      fontWeight: '500',
    },
    empty: {
      paddingVertical: verticalScale(48),
      alignItems: 'center',
    },
    emptyTitle: {
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '800',
    },
    emptySub: {
      color: theme.textSecondary,
      fontSize: moderateScale(13),
      marginTop: verticalScale(6),
      textAlign: 'center',
    },
    emptyCta: {
      marginTop: verticalScale(14),
      backgroundColor: theme.cta,
      paddingHorizontal: scale(16),
      paddingVertical: verticalScale(10),
      borderRadius: moderateScale(12),
    },
    emptyCtaText: {
      color: theme.ctaText,
      fontWeight: '800',
      fontSize: moderateScale(13),
    },
    filterSection: {
      color: theme.text,
      fontSize: moderateScale(13),
      fontWeight: '700',
      marginTop: verticalScale(8),
      marginBottom: verticalScale(8),
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: scale(8),
      marginBottom: verticalScale(6),
    },
    chip: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      borderRadius: moderateScale(999),
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(8),
      backgroundColor: theme.bgMuted,
    },
    chipActive: {
      borderColor: theme.cta,
      backgroundColor: theme.successSoft,
    },
    chipText: {
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      fontWeight: '700',
    },
    chipTextActive: {
      color: theme.text,
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: verticalScale(12),
      marginBottom: verticalScale(4),
      paddingVertical: verticalScale(6),
    },
    toggleLabel: {
      color: theme.text,
      fontSize: moderateScale(14),
      fontWeight: '700',
    },
    toggleTrack: {
      width: moderateScale(44),
      height: moderateScale(26),
      borderRadius: moderateScale(13),
      backgroundColor: theme.border,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      justifyContent: 'center',
      paddingHorizontal: scale(3),
    },
    toggleTrackOn: {
      backgroundColor: theme.cta,
      borderColor: theme.cta,
    },
    toggleThumb: {
      width: moderateScale(18),
      height: moderateScale(18),
      borderRadius: moderateScale(9),
      backgroundColor: theme.bgElevated,
    },
    toggleThumbOn: {
      alignSelf: 'flex-end',
      backgroundColor: theme.ctaText,
    },
    clearFilters: {
      alignSelf: 'flex-start',
      marginTop: verticalScale(8),
      marginBottom: verticalScale(4),
    },
    clearFiltersText: {
      color: theme.accent,
      fontSize: moderateScale(13),
      fontWeight: '700',
    },
  });
}
