import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAllListings, getMyOrders, type Order } from '../data/marketplace';

export const NOTIF_CLEARED_KEY = '@husker/notifCleared';
export const NOTIF_READ_KEY = '@husker/notifRead';

export type AppNotif = {
  id: string;
  title: string;
  subtitle: string;
  detail?: string;
  time: string;
  section: 'Today' | 'Yesterday' | 'Earlier';
  unread: boolean;
  icon: string;
  tint: string;
  welcome?: boolean;
  /** Deep link target */
  route?:
    | { name: 'MyOrders' }
    | { name: 'ListingDetail'; listingId: string }
    | { name: 'MyGrades' }
    | { name: 'Main'; screen?: 'Marketplace' | 'Scan' | 'Home' };
};

function formatTime(ts: number) {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function sectionForTs(ts: number): AppNotif['section'] {
  const now = new Date();
  const startToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const startYesterday = startToday - 24 * 60 * 60 * 1000;
  if (ts >= startToday) return 'Today';
  if (ts >= startYesterday) return 'Yesterday';
  return 'Earlier';
}

function orderNotif(order: Order): AppNotif {
  const side = order.side === 'sell' ? 'Sale' : 'Purchase';
  const statusLabel =
    order.status === 'pending'
      ? 'pending'
      : order.status === 'accepted'
        ? 'accepted — arrange pickup'
        : order.status === 'completed'
          ? 'completed'
          : 'cancelled';

  return {
    id: `order-${order.id}`,
    title: `${side} ${statusLabel}`,
    subtitle: `${order.quantity} bag${order.quantity === 1 ? '' : 's'} · ${order.title}`,
    detail:
      order.status === 'accepted'
        ? `Pickup with ${order.counterpartyName}. Confirm when bags are exchanged.`
        : `${order.counterpartyName} · Total GHS ${order.totalGhs}`,
    time: formatTime(order.createdAt),
    section: sectionForTs(order.createdAt),
    unread: order.status === 'pending' || order.status === 'accepted',
    icon:
      order.status === 'completed'
        ? 'checkmark-circle-outline'
        : order.status === 'cancelled'
          ? 'close-circle-outline'
          : order.status === 'accepted'
            ? 'navigate-outline'
            : 'time-outline',
    tint:
      order.status === 'completed'
        ? '#D7F5E8'
        : order.status === 'cancelled'
          ? '#FDE8E8'
          : '#FFF3D6',
    route: { name: 'MyOrders' },
  };
}

export function buildAppNotifications(readIds: string[] = []): AppNotif[] {
  const readSet = new Set(readIds);
  const orders = getMyOrders().map(orderNotif);
  const myListings = getAllListings()
    .filter((l) => l.mine)
    .map((listing, index) => {
      const active = listing.status !== 'sold';
      return {
        id: `listing-${listing.id}`,
        title: active ? 'Your listing is live' : 'Listing marked sold',
        subtitle: listing.title,
        detail: `GHS ${listing.priceGhs} / ${listing.unit}`,
        time: active ? 'Active' : 'Sold',
        section: (index === 0 ? 'Today' : 'Earlier') as AppNotif['section'],
        unread: active,
        icon: 'storefront-outline',
        tint: '#E8F5C8',
        route: {
          name: 'ListingDetail' as const,
          listingId: listing.id,
        },
      };
    });

  const tip: AppNotif = {
    id: 'tip-grade-a-fresh',
    title: 'Tip: Grade A fresh for feed',
    subtitle: 'Valorization tip',
    detail:
      'Use Grade A fresh husks for animal feed. Scan again anytime to update My grades.',
    time: 'Tip',
    section: 'Yesterday',
    unread: false,
    icon: 'leaf-outline',
    tint: '#EAF1E0',
    route: { name: 'MyGrades' },
  };

  const welcome: AppNotif = {
    id: 'welcome',
    title: 'Welcome to HuskerAI',
    subtitle: 'Scan husks, find buyers, sell smarter.',
    detail: 'Open Market to match manufacturers or processed products.',
    time: 'Joined',
    section: 'Earlier',
    unread: false,
    icon: 'sparkles-outline',
    tint: '#E8F5C8',
    welcome: true,
    route: { name: 'Main', screen: 'Marketplace' },
  };

  return [...orders, ...myListings, tip, welcome].map((n) => ({
    ...n,
    unread: n.unread && !readSet.has(n.id),
  }));
}

async function readStringArray(key: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x) => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export async function getClearedNotifIds(): Promise<string[]> {
  return readStringArray(NOTIF_CLEARED_KEY);
}

export async function getReadNotifIds(): Promise<string[]> {
  return readStringArray(NOTIF_READ_KEY);
}

export async function markNotifsRead(ids: string[]): Promise<string[]> {
  const prev = await getReadNotifIds();
  const next = Array.from(new Set([...prev, ...ids]));
  try {
    await AsyncStorage.setItem(NOTIF_READ_KEY, JSON.stringify(next));
  } catch {
    // optional
  }
  return next;
}

export async function getUnreadNotifCount(): Promise<number> {
  const [cleared, read] = await Promise.all([
    getClearedNotifIds(),
    getReadNotifIds(),
  ]);
  return buildAppNotifications(read).filter(
    (n) => n.unread && !cleared.includes(n.id),
  ).length;
}
