import { useCallback, useMemo, useState } from 'react';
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
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { AppSheetModal } from '../components/AppSheetModal';
import { useApp } from '../context/AppContext';
import {
  getMyOrders,
  getOrderContact,
  hydrateOrders,
  updateOrderStatus,
  type Order,
  type OrderStatus,
} from '../data/marketplace';
import {
  canViewOrderSide,
  getRolePermissions,
} from '../data/rolePermissions';
import { navigationRef } from '../navigation/MainStackNavigator';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { RootStackParamList } from '../navigation/types';
import { openPhone, openWhatsApp } from '../utils/contact';

type Props = NativeStackScreenProps<RootStackParamList, 'MyOrders'>;
type TabKey = 'ongoing' | 'completed' | 'cancelled';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'ongoing', label: 'Ongoing' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

const FLOW_STEPS: Exclude<OrderStatus, 'cancelled'>[] = [
  'pending',
  'accepted',
  'completed',
];

const STEP_LABEL: Record<Exclude<OrderStatus, 'cancelled'>, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  completed: 'Completed',
};

function matchesTab(order: Order, tab: TabKey) {
  if (tab === 'ongoing') return order.status === 'pending' || order.status === 'accepted';
  if (tab === 'completed') return order.status === 'completed';
  return order.status === 'cancelled';
}

function StatusTimeline({
  status,
  styles,
  theme,
}: {
  status: OrderStatus;
  styles: ReturnType<typeof makeStyles>;
  theme: AppTheme;
}) {
  if (status === 'cancelled') {
    return (
      <View style={styles.timeline}>
        <View style={styles.timelineStep}>
          <View style={[styles.timelineDot, styles.timelineDotCancelled]} />
          <Text style={[styles.timelineLabel, styles.timelineLabelCancelled]}>
            Cancelled
          </Text>
        </View>
      </View>
    );
  }

  const currentIndex = FLOW_STEPS.indexOf(status);

  return (
    <View style={styles.timeline}>
      {FLOW_STEPS.map((step, index) => {
        const reached = index <= currentIndex;
        const current = index === currentIndex;
        const isLast = index === FLOW_STEPS.length - 1;
        return (
          <View key={step} style={styles.timelineStepWrap}>
            <View style={styles.timelineStep}>
              <View
                style={[
                  styles.timelineDot,
                  reached && styles.timelineDotReached,
                  current && styles.timelineDotCurrent,
                ]}
              />
              <Text
                style={[
                  styles.timelineLabel,
                  reached && styles.timelineLabelReached,
                  current && styles.timelineLabelCurrent,
                ]}
              >
                {STEP_LABEL[step]}
              </Text>
            </View>
            {!isLast ? (
              <View
                style={[
                  styles.timelineLine,
                  index < currentIndex && {
                    backgroundColor: theme.accent,
                  },
                ]}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export function MyOrdersScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { userRole, endBuyerCategory } = useApp();
  const perms = getRolePermissions(userRole, endBuyerCategory);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<TabKey>('ongoing');
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);

  const refresh = useCallback(() => {
    setOrders(getMyOrders());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void hydrateOrders().then(refresh);
    }, [refresh]),
  );

  const filtered = useMemo(
    () =>
      orders.filter(
        (o) => matchesTab(o, tab) && canViewOrderSide(userRole, o.side),
      ),
    [orders, tab, userRole],
  );

  const setStatus = (id: string, status: Order['status']) => {
    void updateOrderStatus(id, status).then(refresh);
  };

  const confirmCancel = () => {
    if (!cancelTarget) return;
    setStatus(cancelTarget.id, 'cancelled');
    setCancelTarget(null);
  };

  const rebook = (order: Order) => {
    if (!navigationRef.isReady()) return;

    // End buyers / husk buyers only repurchase
    if (order.side === 'buy' && (perms.canBuyProcessed || perms.canBuyHusks)) {
      if (order.listingId) {
        navigationRef.navigate('ConfirmPurchase', { listingId: order.listingId });
        return;
      }
      navigationRef.navigate('Main');
      return;
    }

    // Farmers / manufacturers re-sell only when allowed
    if (order.side === 'sell' && (perms.canSellHusks || perms.canSellProcessed)) {
      if (perms.canSellHusks && order.buyerId) {
        navigationRef.navigate('ConfirmSale', { buyerId: order.buyerId });
        return;
      }
      if (perms.canSellProcessed) {
        navigationRef.navigate('CreateListing');
        return;
      }
    }

    navigationRef.navigate('Main');
  };

  const emptySub =
    tab === 'ongoing'
      ? userRole === 'manufacturer'
        ? 'When farmers send sale requests, they appear here for you to accept.'
        : perms.canBuyProcessed && !perms.canSellHusks
          ? 'Purchases you start will show up here.'
          : perms.canSellHusks && !perms.canBuyHusks
            ? 'Sale requests you send will show up here — mills see them too.'
            : 'Buys and sales you start will show up here.'
      : tab === 'completed'
        ? 'Finished deals will appear in this tab.'
        : 'Cancelled requests will appear here.';

  return (
    <View style={styles.root}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={[styles.header, { paddingTop: insets.top + verticalScale(8) }]}>
        <Pressable style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={styles.headerTitle}>My orders</Text>
        <View style={styles.backBtnPlaceholder} />
      </View>

      <View style={styles.tabsRow}>
        {TABS.map((item) => {
          const active = tab === item.key;
          return (
            <Pressable
              key={item.key}
              style={styles.tabBtn}
              onPress={() => setTab(item.key)}
            >
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {item.label}
              </Text>
              {active ? <View style={styles.tabUnderline} /> : null}
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.list,
          { paddingBottom: insets.bottom + verticalScale(28) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {filtered.map((order) => {
          const sideLabel =
            order.side === 'sell'
              ? perms.canSellProcessed && !perms.canSellHusks
                ? 'Your sale'
                : 'Your sale'
              : 'Your purchase';

          return (
            <View key={order.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Image source={order.image} style={styles.thumb} resizeMode="cover" />
                <View style={styles.cardCopy}>
                  <View style={styles.tagRow}>
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>
                        {order.tag} · {sideLabel}
                      </Text>
                    </View>
                    <View style={styles.rating}>
                      <Ionicons name="star" size={moderateScale(11)} color="#F5B301" />
                      <Text style={styles.ratingText}>{order.rating.toFixed(1)}</Text>
                    </View>
                  </View>
                  <Text style={styles.title} numberOfLines={1}>
                    {userRole === 'manufacturer' && order.side === 'sell'
                      ? `Sale request · ${order.requesterName ?? 'Farmer'}`
                      : order.title}
                  </Text>
                  <View style={styles.locRow}>
                    <Ionicons name="location-outline" size={12} color={theme.textMuted} />
                    <Text style={styles.locText} numberOfLines={1}>
                      {userRole === 'manufacturer' && order.side === 'sell'
                        ? `From farmer · ${order.location}`
                        : userRole === 'farmer' && order.side === 'sell'
                          ? `To ${order.counterpartyName} · ${order.location}`
                          : `${order.counterpartyName} · ${order.location}`}
                    </Text>
                  </View>
                  <Text style={styles.price}>
                    GHS {order.unitPriceGhs}
                    <Text style={styles.priceUnit}> / bag</Text>
                  </Text>
                  <Text style={styles.qty}>
                    {order.quantity} bag{order.quantity === 1 ? '' : 's'}
                    {order.grade ? ` · Grade ${order.grade}` : ''}
                    {order.estimatedFreshWeightKg != null
                      ? ` · ~${Math.round(order.estimatedFreshWeightKg)}kg fresh`
                      : ''}
                    {' · '}
                    Total GHS {order.totalGhs}
                  </Text>
                </View>
              </View>

              <StatusTimeline status={order.status} styles={styles} theme={theme} />

              {tab === 'ongoing' ? (
                <View style={styles.ongoingCol}>
                  {(() => {
                    const contact = getOrderContact(order, userRole);
                    const phone = contact.phone?.trim();
                    const wa = (contact.whatsapp || contact.phone)?.trim();
                    const showContact =
                      order.status === 'accepted' ||
                      (order.status === 'pending' &&
                        !(order.side === 'sell' && userRole === 'farmer'));
                    if (!showContact) return null;
                    return (
                      <View style={styles.contactRow}>
                        {phone ? (
                          <Pressable
                            style={styles.contactBtn}
                            onPress={() => openPhone(phone)}
                          >
                            <Ionicons name="call-outline" size={14} color={theme.text} />
                            <Text style={styles.contactBtnText}>Call</Text>
                          </Pressable>
                        ) : null}
                        {wa ? (
                          <Pressable
                            style={styles.contactBtn}
                            onPress={() =>
                              openWhatsApp(
                                wa,
                                `Hi, following up on my HuskerAI order: ${order.title} (${order.quantity} bags).`,
                              )
                            }
                          >
                            <Ionicons name="logo-whatsapp" size={14} color={theme.text} />
                            <Text style={styles.contactBtnText}>WhatsApp</Text>
                          </Pressable>
                        ) : null}
                        {!phone && !wa && contact.companyBuyerId ? (
                          <Pressable
                            style={styles.contactBtn}
                            onPress={() => {
                              if (navigationRef.isReady()) {
                                navigationRef.navigate('CompanyChat', {
                                  buyerId: contact.companyBuyerId!,
                                });
                              }
                            }}
                          >
                            <Ionicons
                              name="chatbubble-outline"
                              size={14}
                              color={theme.text}
                            />
                            <Text style={styles.contactBtnText}>Message</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    );
                  })()}

                  <View style={styles.actions}>
                    <Pressable
                      style={styles.secondaryBtn}
                      onPress={() => setCancelTarget(order)}
                    >
                      <Text style={styles.secondaryBtnText}>Cancel</Text>
                    </Pressable>
                    {order.side === 'sell' &&
                    userRole === 'farmer' &&
                    order.status === 'pending' ? (
                      <View style={styles.waitingPill}>
                        <Text style={styles.waitingText}>Waiting for mill</Text>
                      </View>
                    ) : order.status === 'pending' ? (
                      <Pressable
                        style={styles.primaryBtn}
                        onPress={() => setStatus(order.id, 'accepted')}
                      >
                        <Text style={styles.primaryBtnText}>
                          {userRole === 'manufacturer' && order.side === 'sell'
                            ? 'Accept request'
                            : 'Accept'}
                        </Text>
                      </Pressable>
                    ) : (
                      <View style={styles.completeCol}>
                        <Text style={styles.pickupHint}>
                          Arrange pickup, then confirm when bags are exchanged.
                        </Text>
                        <Pressable
                          style={styles.primaryBtn}
                          onPress={() => setStatus(order.id, 'completed')}
                        >
                          <Text style={styles.primaryBtnText}>Confirm pickup done</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                </View>
              ) : null}

              {tab === 'completed' ? (
                <View style={styles.actions}>
                  <Pressable style={styles.secondaryBtn} onPress={() => rebook(order)}>
                    <Text style={styles.secondaryBtnText}>
                      {perms.reorderLabel(order.side)}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={styles.primaryBtn}
                    onPress={() => navigation.navigate('Main')}
                  >
                    <Text style={styles.primaryBtnText}>{perms.orderPrimaryLabel}</Text>
                  </Pressable>
                </View>
              ) : null}

              {tab === 'cancelled' ? (
                <Pressable style={styles.fullPrimaryBtn} onPress={() => rebook(order)}>
                  <Text style={styles.primaryBtnText}>
                    {perms.reorderLabel(order.side)}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}

        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="receipt-outline" size={moderateScale(40)} color={theme.textMuted} />
            <Text style={styles.emptyTitle}>No {tab} orders</Text>
            <Text style={styles.emptySub}>{emptySub}</Text>
          </View>
        ) : null}
      </ScrollView>

      <AppSheetModal
        visible={Boolean(cancelTarget)}
        title="Cancel this order?"
        message={
          cancelTarget
            ? `This will cancel “${cancelTarget.title}” (${cancelTarget.quantity} bag${
                cancelTarget.quantity === 1 ? '' : 's'
              }). You can start a new request later if this was a mistake.`
            : undefined
        }
        cancelLabel="Keep order"
        confirmLabel="Yes, cancel"
        confirmDanger
        onConfirm={confirmCancel}
        onClose={() => setCancelTarget(null)}
      />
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
      paddingHorizontal: scale(16),
      paddingBottom: verticalScale(6),
    },
    backBtn: {
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(20),
      backgroundColor: theme.bgMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    backBtnPlaceholder: { width: moderateScale(40) },
    headerTitle: {
      color: theme.text,
      fontSize: moderateScale(17),
      fontWeight: '800',
    },
    tabsRow: {
      flexDirection: 'row',
      paddingHorizontal: scale(20),
      gap: scale(22),
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
    },
    tabBtn: {
      paddingBottom: verticalScale(10),
      paddingTop: verticalScale(6),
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
    list: {
      paddingHorizontal: scale(16),
      paddingTop: verticalScale(14),
      gap: verticalScale(14),
    },
    card: {
      borderRadius: moderateScale(18),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      backgroundColor: theme.bgElevated,
      padding: scale(12),
    },
    cardTop: {
      flexDirection: 'row',
      gap: scale(12),
    },
    thumb: {
      width: moderateScale(78),
      height: moderateScale(78),
      borderRadius: moderateScale(14),
      backgroundColor: theme.inputBg,
    },
    cardCopy: { flex: 1, minWidth: 0 },
    tagRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: verticalScale(4),
    },
    tag: {
      backgroundColor: theme.successSoft,
      borderRadius: moderateScale(999),
      paddingHorizontal: scale(8),
      paddingVertical: verticalScale(3),
      maxWidth: '78%',
    },
    tagText: {
      color: theme.ctaText,
      fontSize: moderateScale(10),
      fontWeight: '700',
    },
    rating: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(3),
    },
    ratingText: {
      color: theme.text,
      fontSize: moderateScale(11),
      fontWeight: '700',
    },
    title: {
      color: theme.text,
      fontSize: moderateScale(15),
      fontWeight: '800',
    },
    locRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(3),
      marginTop: verticalScale(2),
    },
    locText: {
      flex: 1,
      color: theme.textMuted,
      fontSize: moderateScale(11),
    },
    price: {
      marginTop: verticalScale(4),
      color: theme.accent,
      fontSize: moderateScale(14),
      fontWeight: '800',
    },
    priceUnit: {
      color: theme.textSecondary,
      fontSize: moderateScale(11),
      fontWeight: '500',
    },
    qty: {
      marginTop: verticalScale(2),
      color: theme.textSecondary,
      fontSize: moderateScale(11),
    },
    timeline: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginTop: verticalScale(12),
      paddingTop: verticalScale(10),
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
    },
    timelineStepWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'flex-start',
    },
    timelineStep: {
      alignItems: 'center',
      minWidth: scale(56),
    },
    timelineDot: {
      width: moderateScale(10),
      height: moderateScale(10),
      borderRadius: moderateScale(5),
      backgroundColor: theme.border,
      marginBottom: verticalScale(4),
    },
    timelineDotReached: {
      backgroundColor: theme.accent,
    },
    timelineDotCurrent: {
      width: moderateScale(12),
      height: moderateScale(12),
      borderRadius: moderateScale(6),
      backgroundColor: theme.cta,
      borderWidth: 2,
      borderColor: theme.accent,
    },
    timelineDotCancelled: {
      backgroundColor: theme.danger,
    },
    timelineLabel: {
      color: theme.textMuted,
      fontSize: moderateScale(10),
      fontWeight: '600',
      textAlign: 'center',
    },
    timelineLabelReached: {
      color: theme.textSecondary,
    },
    timelineLabelCurrent: {
      color: theme.text,
      fontWeight: '800',
    },
    timelineLabelCancelled: {
      color: theme.danger,
      fontWeight: '800',
    },
    timelineLine: {
      flex: 1,
      height: 2,
      backgroundColor: theme.border,
      marginTop: moderateScale(4),
      marginHorizontal: scale(2),
    },
    actions: {
      flexDirection: 'row',
      gap: scale(10),
      marginTop: verticalScale(12),
      alignItems: 'center',
    },
    waitingPill: {
      flex: 1,
      height: verticalScale(40),
      borderRadius: moderateScale(12),
      backgroundColor: theme.bgMuted,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: scale(8),
    },
    waitingText: {
      color: theme.textSecondary,
      fontSize: moderateScale(12),
      fontWeight: '700',
      textAlign: 'center',
    },
    ongoingCol: {
      gap: verticalScale(10),
    },
    contactRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: scale(8),
    },
    contactBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(6),
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(8),
      borderRadius: moderateScale(10),
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      backgroundColor: theme.bgElevated,
    },
    contactBtnText: {
      color: theme.text,
      fontSize: moderateScale(12),
      fontWeight: '700',
    },
    completeCol: {
      flex: 1,
      gap: verticalScale(6),
    },
    pickupHint: {
      color: theme.textMuted,
      fontSize: moderateScale(11),
      fontWeight: '600',
      textAlign: 'center',
    },
    secondaryBtn: {
      flex: 1,
      height: verticalScale(40),
      borderRadius: moderateScale(12),
      backgroundColor: theme.bgMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondaryBtnText: {
      color: theme.text,
      fontSize: moderateScale(13),
      fontWeight: '700',
    },
    primaryBtn: {
      flex: 1,
      height: verticalScale(40),
      borderRadius: moderateScale(12),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fullPrimaryBtn: {
      marginTop: verticalScale(12),
      height: verticalScale(40),
      borderRadius: moderateScale(12),
      backgroundColor: theme.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnText: {
      color: theme.ctaText,
      fontSize: moderateScale(13),
      fontWeight: '800',
    },
    empty: {
      paddingVertical: verticalScale(64),
      alignItems: 'center',
      paddingHorizontal: scale(28),
    },
    emptyTitle: {
      marginTop: verticalScale(12),
      color: theme.text,
      fontSize: moderateScale(16),
      fontWeight: '800',
    },
    emptySub: {
      marginTop: verticalScale(6),
      color: theme.textMuted,
      fontSize: moderateScale(13),
      textAlign: 'center',
      lineHeight: moderateScale(18),
    },
  });
}
