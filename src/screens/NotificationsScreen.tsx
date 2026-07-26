import { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { moderateScale, scale, verticalScale } from 'react-native-size-matters';
import { AppSheetModal } from '../components/AppSheetModal';
import type { AppTheme } from '../theme/colors';
import { useTheme } from '../theme/useTheme';
import type { RootStackParamList } from '../navigation/types';
import { hydrateMarketplace, hydrateOrders } from '../data/marketplace';
import {
  buildAppNotifications,
  getClearedNotifIds,
  getReadNotifIds,
  markNotifsRead,
  NOTIF_CLEARED_KEY,
  type AppNotif,
} from '../utils/notifications';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

const SECTIONS: AppNotif['section'][] = ['Today', 'Yesterday', 'Earlier'];

export function NotificationsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [items, setItems] = useState<AppNotif[]>([]);
  const [clearedIds, setClearedIds] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);

  const refresh = useCallback(async () => {
    // Notifications are derived from order/listing state - this screen can be the first one
    // visited in a session, so make sure both caches are populated before reading them.
    const [cleared, read] = await Promise.all([
      getClearedNotifIds(),
      getReadNotifIds(),
      hydrateOrders(),
      hydrateMarketplace(),
    ]);
    setClearedIds(cleared);
    setItems(buildAppNotifications(read));
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const visible = useMemo(
    () => items.filter((n) => !clearedIds.includes(n.id)),
    [items, clearedIds],
  );

  const grouped = useMemo(() => {
    return SECTIONS.map((section) => ({
      section,
      items: visible.filter((n) => n.section === section),
    })).filter((g) => g.items.length > 0);
  }, [visible]);

  const persistCleared = async (ids: string[]) => {
    setClearedIds(ids);
    try {
      await AsyncStorage.setItem(NOTIF_CLEARED_KEY, JSON.stringify(ids));
    } catch {
      // optional
    }
  };

  const openItem = async (n: AppNotif) => {
    await markNotifsRead([n.id]);
    setItems((prev) =>
      prev.map((item) => (item.id === n.id ? { ...item, unread: false } : item)),
    );
    const route = n.route;
    if (!route) return;
    if (route.name === 'MyOrders') {
      navigation.navigate('MyOrders');
      return;
    }
    if (route.name === 'ListingDetail') {
      navigation.navigate('ListingDetail', { listingId: route.listingId });
      return;
    }
    if (route.name === 'MyGrades') {
      navigation.navigate('MyGrades');
      return;
    }
    if (route.name === 'Main') {
      navigation.navigate('Main', route.screen ? { screen: route.screen } : undefined);
    }
  };

  const dismissItem = (id: string) => {
    void persistCleared(Array.from(new Set([...clearedIds, id])));
  };

  return (
    <View style={styles.root}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={[styles.header, { paddingTop: insets.top + verticalScale(8) }]}>
        <Pressable style={styles.headerIconBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={22} color={theme.text} />
        </Pressable>
        <Text style={styles.headerTitle}>NOTIFICATIONS</Text>
        <Pressable style={styles.headerIconBtn} onPress={() => setMenuOpen(true)}>
          <Ionicons name="ellipsis-vertical" size={18} color={theme.text} />
        </Pressable>
      </View>

      {visible.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>No notifications</Text>
          <Text style={styles.emptySub}>
            Sale requests, listing updates, and tips will show up here.
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + verticalScale(28) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {grouped.map((group) => (
            <View key={group.section} style={styles.section}>
              <Text style={styles.sectionLabel}>{group.section}</Text>
              {group.items.map((n, index) => (
                <Pressable
                  key={n.id}
                  style={[
                    styles.row,
                    index < group.items.length - 1 && styles.rowBorder,
                  ]}
                  onPress={() => openItem(n)}
                >
                  <View style={[styles.iconBox, { backgroundColor: n.tint }]}>
                    <Ionicons
                      name={n.icon as keyof typeof Ionicons.glyphMap}
                      size={moderateScale(18)}
                      color={theme.splash}
                    />
                  </View>

                  <View style={styles.copy}>
                    <View style={styles.titleRow}>
                      <Text style={styles.title} numberOfLines={1}>
                        {n.title}
                      </Text>
                      <Text style={styles.time}>{n.time}</Text>
                    </View>
                    <Text style={styles.subtitle} numberOfLines={1}>
                      {n.subtitle}
                    </Text>
                    {n.detail ? (
                      <Text style={styles.detail} numberOfLines={2}>
                        {n.detail}
                      </Text>
                    ) : null}
                    {n.unread ? <View style={styles.unreadDot} /> : null}

                    {n.welcome ? (
                      <View style={styles.welcomeActions}>
                        <Pressable
                          style={styles.primaryPill}
                          onPress={() =>
                            navigation.navigate('Main', { screen: 'Marketplace' })
                          }
                        >
                          <Text style={styles.primaryPillText}>Open market</Text>
                        </Pressable>
                        <Pressable
                          style={styles.secondaryPill}
                          onPress={() => dismissItem(n.id)}
                        >
                          <Text style={styles.secondaryPillText}>Dismiss</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                </Pressable>
              ))}
            </View>
          ))}
        </ScrollView>
      )}

      <AppSheetModal
        visible={menuOpen}
        title="Notifications"
        options={[
          { key: 'read', label: 'Mark all as read' },
          { key: 'clear', label: 'Clear all', danger: true },
        ]}
        onSelect={(key) => {
          if (key === 'read') {
            void markNotifsRead(items.map((n) => n.id)).then(() => {
              setItems((prev) => prev.map((n) => ({ ...n, unread: false })));
            });
            setMenuOpen(false);
            return;
          }
          if (key === 'clear') {
            void persistCleared(
              Array.from(new Set([...clearedIds, ...items.map((n) => n.id)])),
            );
            setMenuOpen(false);
          }
        }}
        onClose={() => setMenuOpen(false)}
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
      paddingHorizontal: scale(12),
      paddingBottom: verticalScale(10),
    },
    headerIconBtn: {
      width: moderateScale(40),
      height: moderateScale(40),
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      color: theme.text,
      fontSize: moderateScale(13),
      fontWeight: '800',
      letterSpacing: 1,
    },
    emptyWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: scale(28),
    },
    emptyTitle: {
      color: theme.text,
      fontSize: moderateScale(18),
      fontWeight: '800',
      marginBottom: verticalScale(8),
    },
    emptySub: {
      color: theme.textSecondary,
      fontSize: moderateScale(14),
      lineHeight: moderateScale(20),
      textAlign: 'center',
    },
    list: { paddingHorizontal: scale(16) },
    section: { marginBottom: verticalScale(16) },
    sectionLabel: {
      color: theme.textMuted,
      fontSize: moderateScale(12),
      fontWeight: '700',
      marginBottom: verticalScale(8),
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    row: {
      flexDirection: 'row',
      gap: scale(12),
      paddingVertical: verticalScale(12),
    },
    rowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
    },
    iconBox: {
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(12),
      alignItems: 'center',
      justifyContent: 'center',
    },
    copy: { flex: 1, minWidth: 0 },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: scale(8),
    },
    title: {
      flex: 1,
      color: theme.text,
      fontWeight: '800',
      fontSize: moderateScale(14),
    },
    time: {
      color: theme.textMuted,
      fontSize: moderateScale(11),
      fontWeight: '600',
    },
    subtitle: {
      marginTop: 2,
      color: theme.textSecondary,
      fontSize: moderateScale(12),
    },
    detail: {
      marginTop: 4,
      color: theme.textMuted,
      fontSize: moderateScale(12),
      lineHeight: moderateScale(16),
    },
    unreadDot: {
      marginTop: verticalScale(6),
      width: moderateScale(8),
      height: moderateScale(8),
      borderRadius: moderateScale(4),
      backgroundColor: theme.accent,
    },
    welcomeActions: {
      flexDirection: 'row',
      gap: scale(8),
      marginTop: verticalScale(10),
    },
    primaryPill: {
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(8),
      borderRadius: moderateScale(999),
      backgroundColor: theme.cta,
    },
    primaryPillText: {
      color: '#FFFFFF',
      fontWeight: '800',
      fontSize: moderateScale(12),
    },
    secondaryPill: {
      paddingHorizontal: scale(12),
      paddingVertical: verticalScale(8),
      borderRadius: moderateScale(999),
      borderWidth: 1.5,
      borderColor: theme.border,
    },
    secondaryPillText: {
      color: theme.text,
      fontWeight: '700',
      fontSize: moderateScale(12),
    },
  });
}
