import { Alert } from 'react-native';
import type { EndBuyerCategory, UserRole } from '../types';
import { listingMatchesEndBuyer } from './endBuyerCategories';
import { roleFromApi } from '../utils/apiMappers';
import {
  ApiError,
  listingsApi,
  manufacturersApi,
  ordersApi,
  type ApiHuskGrade,
  type ApiOrderStatus,
  type ListingResponse,
  type ManufacturerBuyingOffer,
  type ManufacturerSummaryResponse,
  type OrderResponse,
} from '../api';

export type ListingKind = 'raw_husk' | 'processed';

export type OrderStatus = 'pending' | 'accepted' | 'completed' | 'cancelled';

export type BuyerCategory = {
  key: string;
  label: string;
  icon:
    | 'leaf-outline'
    | 'nutrition-outline'
    | 'flame-outline'
    | 'cube-outline'
    | 'water-outline'
    | 'basket-outline';
};

/**
 * Manufacturer profile — farmers sell husks to these. Each card corresponds to ONE of that
 * manufacturer's real standing buying offers (a BUYING+RAW_HUSK listing), not the manufacturer
 * account itself — `id` is that listing's id, so `createOrder` can place a real order against it
 * directly. A manufacturer with offers on multiple grades shows as multiple cards, one per grade.
 */
export type Buyer = {
  id: string;
  name: string;
  title: string;
  location: string;
  address: string;
  phone?: string;
  whatsapp?: string;
  hours: string;
  rating: number;
  offer: string;
  offerGhs: number;
  marketRate: string;
  unit: string;
  verified: boolean;
  nearby: boolean;
  image: number;
  heroImage: number;
  categories: BuyerCategory[];
  about: string;
  /** The grade this specific offer is for - used to default ConfirmSaleScreen's grade picker. */
  grade: Exclude<ApiHuskGrade, null>;
};

export type Listing = {
  id: string;
  kind: ListingKind;
  sellerRole: Exclude<UserRole, null>;
  sellerId: string;
  sellerName: string;
  title: string;
  productType: string;
  grade?: 'A' | 'B' | 'C';
  priceGhs: number;
  marketRateGhs: number;
  unit: string;
  /** Bags available (farmer husk listings) — farmer-declared, defaults to the AI bag estimate */
  quantityBags?: number;
  /** The scan's own AI weight estimate, shown alongside the declared bag count for transparency -
   * only present for a scan-sourced (raw-husk) listing. */
  estimatedFreshWeightKg?: number | null;
  /** When the grade was last verified by a scan - only present for a scan-sourced listing. */
  gradeVerifiedAt?: string | null;
  /** True once gradeVerifiedAt is past the server's staleness threshold. */
  gradeStale?: boolean | null;
  /** True when unit price came from AI estimate (not manual) */
  aiPriced?: boolean;
  location: string;
  phone?: string;
  whatsapp?: string;
  rating: number;
  verified: boolean;
  nearby: boolean;
  /** Bundled asset (demo / fallback) */
  image: number;
  /** User-uploaded photo shown in market when set */
  imageUri?: string | null;
  about: string;
  mine?: boolean;
  status?: 'active' | 'sold';
};

export type MarketFilters = {
  query?: string;
  region?: string;
  grade?: 'A' | 'B' | 'C' | '';
  maxPrice?: number | null;
  verifiedOnly?: boolean;
};

export type Order = {
  id: string;
  listingId: string | null;
  buyerId: string | null;
  /** Other party shown to the actor who created the order */
  counterpartyName: string;
  /** Farmer / person who sent a sale request (for manufacturers) */
  requesterName?: string;
  /** Counterparty contact for Call / WhatsApp */
  phone?: string;
  whatsapp?: string;
  /** Farmer contact on sale requests (manufacturer side) */
  requesterPhone?: string;
  title: string;
  tag: string;
  location: string;
  rating: number;
  quantity: number;
  grade: string | null;
  unitPriceGhs: number;
  totalGhs: number;
  status: OrderStatus;
  side: 'sell' | 'buy';
  image: number;
  createdAt: number;
  /** The scan's own AI weight estimate behind the listing, for buyer transparency. */
  estimatedFreshWeightKg?: number | null;
};

const IMG_HUSK = require('../../assets/images/myhusk.png');
const IMG_HUSK2 = require('../../assets/images/myhusk2.png');
const IMG_PLANT = require('../../assets/images/manufacturer-plant.png');
const IMG_FEED = require('../../assets/images/cocoa-bag-thumb.png');

// In-memory caches - the same "async hydrate, then synchronous reads" pattern this module
// already used for AsyncStorage-backed data, now backed by the real API instead. Screens read
// via the synchronous getters below (mirroring how they always have); hydrate*() functions do
// the network work and repopulate these arrays.
let listings: Listing[] = [];
let buyers: Buyer[] = [];
let orders: Order[] = [];

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}

function listingFromApi(l: ListingResponse, mine: boolean): Listing {
  const isRawHusk = l.kind === 'RAW_HUSK';
  const grade = l.grade ?? undefined;
  return {
    id: l.id,
    kind: isRawHusk ? 'raw_husk' : 'processed',
    sellerRole: roleFromApi(l.ownerRole) ?? 'farmer',
    sellerId: l.ownerId,
    sellerName: l.ownerName,
    title: l.title ?? (isRawHusk ? `Grade ${grade ?? ''} husks`.trim() : (l.productType ?? 'Product')),
    productType: l.productType ?? (isRawHusk ? 'Raw husk' : 'Processed'),
    grade,
    priceGhs: l.pricePerBagGhs,
    // No independent server-side "market rate" concept - a modest reference baseline, cosmetic only.
    marketRateGhs: Math.round(l.pricePerBagGhs * 0.95),
    unit: 'Per bag',
    quantityBags: l.quantityBags ?? undefined,
    estimatedFreshWeightKg: l.estimatedFreshWeightKg,
    gradeVerifiedAt: l.gradeVerifiedAt,
    gradeStale: l.gradeStale,
    aiPriced: isRawHusk,
    location: l.region ?? 'Ghana',
    phone: l.ownerPhone ?? undefined,
    whatsapp: l.ownerWhatsapp ?? l.ownerPhone ?? undefined,
    rating: 4.7,
    verified: l.ownerVerified,
    nearby: false,
    image: isRawHusk ? IMG_HUSK : IMG_FEED,
    imageUri: null,
    about: l.title ?? '',
    mine,
    status: l.status === 'SOLD' || l.status === 'CANCELLED' ? 'sold' : 'active',
  };
}

function buyerFromOffer(m: ManufacturerSummaryResponse, offer: ManufacturerBuyingOffer): Buyer {
  const location = [m.town, m.region].filter(Boolean).join(', ') || 'Ghana';
  return {
    id: offer.listingId,
    name: m.businessName,
    title: `Grade ${offer.grade} husk buyer`,
    location,
    address: m.address || location,
    phone: m.phone ?? undefined,
    whatsapp: m.whatsapp ?? m.phone ?? undefined,
    hours: 'Contact for hours',
    rating: 4.7,
    offer: `GHS ${offer.pricePerBagGhs}`,
    offerGhs: offer.pricePerBagGhs,
    marketRate: `GHS ${Math.round(offer.pricePerBagGhs * 0.95)}`,
    unit: 'Per bag',
    verified: m.verified,
    nearby: false,
    image: IMG_HUSK,
    heroImage: IMG_PLANT,
    categories: [
      { key: `grade${offer.grade}`, label: `Grade ${offer.grade}`, icon: 'leaf-outline' },
    ],
    about: `${m.businessName} is looking to buy Grade ${offer.grade} cocoa husks.`,
    grade: offer.grade,
  };
}

function orderStatusFromApi(status: ApiOrderStatus): OrderStatus {
  if (status === 'PENDING') return 'pending';
  if (status === 'ACCEPTED') return 'accepted';
  if (status === 'COMPLETED') return 'completed';
  return 'cancelled'; // REJECTED and CANCELLED both read as "cancelled" locally - no separate state exists
}

function orderTitleFromApi(o: OrderResponse): string {
  if (o.listingTitle) return o.listingTitle;
  if (o.listingKind === 'PROCESSED') return o.listingProductType ?? 'Processed product';
  return o.listingGrade ? `Grade ${o.listingGrade} husks` : 'Cocoa husks';
}

function orderFromApi(o: OrderResponse): Order {
  const side: 'sell' | 'buy' = o.viewerRole === 'SELLER' ? 'sell' : 'buy';
  const counterpartyName = side === 'buy' ? o.sellerName : o.buyerName;
  const phone = (side === 'buy' ? o.sellerPhone : o.buyerPhone) ?? undefined;
  const whatsapp = (side === 'buy' ? o.sellerWhatsapp : o.buyerWhatsapp) ?? phone;
  // Location isn't on the order itself - best-effort enrich from whichever cache already has it.
  const cachedListing = listings.find((l) => l.id === o.listingId);
  const cachedBuyer = buyers.find((b) => b.id === o.listingId);
  const location = cachedListing?.location ?? cachedBuyer?.location ?? 'Ghana';

  return {
    id: o.id,
    listingId: o.listingId,
    buyerId: o.buyerId,
    counterpartyName,
    phone,
    whatsapp,
    title: orderTitleFromApi(o),
    tag: o.listingKind === 'RAW_HUSK' ? 'Raw husk' : (o.listingProductType ?? 'Product'),
    location,
    rating: 4.7,
    quantity: o.quantityBags,
    grade: o.listingGrade,
    unitPriceGhs: o.agreedPricePerBagGhs,
    totalGhs: o.totalPrice,
    status: orderStatusFromApi(o.status),
    side,
    image: o.listingKind === 'RAW_HUSK' ? IMG_HUSK2 : IMG_FEED,
    createdAt: Date.parse(o.createdAt) || Date.now(),
    estimatedFreshWeightKg: o.listingEstimatedFreshWeightKg,
  };
}

/** Fetches everything the marketplace screens can show: other people's active listings (raw husk
 * + processed) plus the viewer's own listings in any status, merged into one cache. */
export async function hydrateListings(): Promise<void> {
  try {
    const [rawHusk, processed, mine] = await Promise.all([
      listingsApi.searchListings({ direction: 'SELLING', kind: 'RAW_HUSK', status: 'LISTED', size: 100 }),
      listingsApi.searchListings({ direction: 'SELLING', kind: 'PROCESSED', status: 'LISTED', size: 100 }),
      listingsApi.myListings(100),
    ]);
    const myIds = new Set(mine.content.map((l) => l.id));
    const merged = new Map<string, ListingResponse>();
    for (const l of [...rawHusk.content, ...processed.content, ...mine.content]) {
      merged.set(l.id, l);
    }
    listings = Array.from(merged.values()).map((l) => listingFromApi(l, myIds.has(l.id)));
  } catch {
    // keep whatever was cached before - a transient failure shouldn't blank the screen
  }
}

/** Flattens each manufacturer's real standing buying offers into one Buyer card per offer. */
export async function hydrateManufacturers(): Promise<void> {
  try {
    const page = await manufacturersApi.listManufacturers(0, 100);
    buyers = page.content.flatMap((m) => m.buyingOffers.map((offer) => buyerFromOffer(m, offer)));
  } catch {
    // keep whatever was cached before
  }
}

export async function hydrateMarketplace(): Promise<void> {
  await Promise.all([hydrateListings(), hydrateManufacturers()]);
}

export function getBuyerById(id: string): Buyer | undefined {
  return buyers.find((b) => b.id === id);
}

/** Manufacturers matched to a scanned husk grade */
export function getBuyersForGrade(grade: 'A' | 'B' | 'C'): Buyer[] {
  const matching = buyers.filter((b) => b.grade === grade);
  if (matching.length > 0) return matching;
  return grade === 'C' ? buyers : [];
}

export function getListingById(id: string): Listing | undefined {
  return listings.find((l) => l.id === id);
}

export function getAllListings(): Listing[] {
  return [...listings];
}

/**
 * Marketplace visibility by role (supply chain):
 * - Farmer → manufacturers buying husks (BUYERS) + own husk listings
 * - Manufacturer → farmer husk supply + own processed products
 * - End buyer (poultry / feeders / …) → manufacturer processed products only
 */
export function getListingsForRole(
  role: Exclude<UserRole, null>,
  tab: string,
  endBuyerCategory: EndBuyerCategory = null,
): Listing[] | Buyer[] {
  const activeOnly = (l: Listing) => (l.status ?? 'active') !== 'sold';

  if (role === 'farmer') {
    if (tab === 'mine') {
      return listings.filter(
        (l) => l.kind === 'raw_husk' && l.sellerRole === 'farmer' && l.mine,
      );
    }
    if (tab === 'nearby') return buyers.filter((b) => b.nearby);
    return buyers;
  }

  if (role === 'manufacturer') {
    if (tab === 'mine') {
      return listings.filter(
        (l) => l.kind === 'processed' && l.sellerRole === 'manufacturer' && l.mine,
      );
    }
    return listings.filter(
      (l) =>
        l.kind === 'raw_husk' &&
        l.sellerRole === 'farmer' &&
        activeOnly(l),
    );
  }

  let processed = listings.filter(
    (l) =>
      l.kind === 'processed' &&
      l.sellerRole === 'manufacturer' &&
      activeOnly(l),
  );
  if (endBuyerCategory) {
    const matched = processed.filter((l) =>
      listingMatchesEndBuyer(l.productType, l.title, endBuyerCategory),
    );
    if (matched.length > 0) processed = matched;
  }
  if (tab === 'nearby') {
    return processed.filter((l) => l.nearby);
  }
  return processed;
}

export function applyMarketFilters(
  items: (Listing | Buyer)[],
  filters: MarketFilters,
): (Listing | Buyer)[] {
  const q = filters.query?.trim().toLowerCase() ?? '';
  const region = filters.region?.trim().toLowerCase() ?? '';
  return items.filter((item) => {
    if ('offerGhs' in item) {
      const buyer = item;
      if (q) {
        const hay = `${buyer.name} ${buyer.title} ${buyer.location} ${buyer.about}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (region && !buyer.location.toLowerCase().includes(region)) return false;
      if (filters.verifiedOnly && !buyer.verified) return false;
      if (filters.maxPrice != null && buyer.offerGhs > filters.maxPrice) return false;
      return true;
    }
    const listing = item;
    if (q) {
      const hay =
        `${listing.title} ${listing.sellerName} ${listing.location} ${listing.productType} ${listing.about}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (region && !listing.location.toLowerCase().includes(region)) return false;
    if (filters.grade && listing.grade !== filters.grade) return false;
    if (filters.verifiedOnly && !listing.verified) return false;
    if (filters.maxPrice != null && listing.priceGhs > filters.maxPrice) return false;
    return true;
  });
}

export async function createListing(input: {
  kind: ListingKind;
  sellerRole: Exclude<UserRole, null>;
  title: string;
  productType: string;
  grade?: 'A' | 'B' | 'C';
  priceGhs: number;
  quantityBags?: number;
  scanId?: string;
}): Promise<Listing> {
  const created = await listingsApi.createListing({
    direction: 'SELLING',
    kind: input.kind === 'raw_husk' ? 'RAW_HUSK' : 'PROCESSED',
    title: input.title,
    scanId: input.kind === 'raw_husk' ? input.scanId : undefined,
    productType: input.kind === 'processed' ? input.productType : undefined,
    pricePerBagGhs: input.priceGhs,
    quantityBags: input.quantityBags,
  });
  const listing = listingFromApi(created, true);
  listings = [listing, ...listings];
  return listing;
}

/** Re-verifies a raw-husk listing with a fresh scan once its grade verification has gone stale -
 * re-derives grade/weight/price from the new scan server-side, same as creation did. */
export async function rescanListing(
  id: string,
  imageUris: string[],
  freshWeightKg?: number,
): Promise<Listing | undefined> {
  const updated = await listingsApi.rescanListing(id, imageUris, freshWeightKg);
  const listing = listingFromApi(updated, true);
  listings = listings.map((l) => (l.id === id ? listing : l));
  return listing;
}

export async function updateListing(
  id: string,
  patch: Partial<Pick<Listing, 'title' | 'productType' | 'priceGhs' | 'quantityBags'>>,
): Promise<Listing | undefined> {
  const updated = await listingsApi.updateListing(id, {
    title: patch.title,
    productType: patch.productType,
    pricePerBagGhs: patch.priceGhs,
    quantityBags: patch.quantityBags,
  });
  const listing = listingFromApi(updated, true);
  listings = listings.map((l) => (l.id === id ? listing : l));
  return listing;
}

/** No hard-delete endpoint exists (listings are an audit trail) - cancelling achieves the same
 * user-visible outcome: the listing disappears from the marketplace for everyone else. */
export async function deleteListing(id: string): Promise<boolean> {
  try {
    await listingsApi.cancelListing(id);
    listings = listings.filter((l) => l.id !== id);
    return true;
  } catch {
    return false;
  }
}

/** Same reasoning as deleteListing - there's no owner-direct "mark sold" action server-side
 * (SOLD only happens via a completed order), so cancelling is the closest available equivalent:
 * it hides the listing from other buyers, matching what this action visually promises. */
export async function markListingSold(id: string): Promise<Listing | undefined> {
  try {
    await listingsApi.cancelListing(id);
  } catch (err) {
    Alert.alert('Could not update listing', errorMessage(err));
    return undefined;
  }
  let updated: Listing | undefined;
  listings = listings.map((l) => {
    if (l.id !== id) return l;
    updated = { ...l, status: 'sold' };
    return updated;
  });
  return updated;
}

export function listingImageSource(listing: Listing) {
  return listing.imageUri ? { uri: listing.imageUri } : listing.image;
}

export async function createOrder(input: {
  listingId: string | null;
  buyerId: string | null;
  quantity: number;
  message?: string;
}): Promise<Order | undefined> {
  const targetListingId = input.listingId ?? input.buyerId;
  if (!targetListingId) {
    Alert.alert('Could not send request', 'This listing is no longer available.');
    return undefined;
  }
  try {
    const created = await ordersApi.createOrder(targetListingId, input.quantity, input.message);
    const order = orderFromApi(created);
    orders = [order, ...orders];
    return order;
  } catch (err) {
    Alert.alert('Could not send request', errorMessage(err));
    return undefined;
  }
}

/** Resolve Call/WhatsApp contact for an order - both are already resolved server-side onto the
 * order itself (see orderFromApi); companyBuyerId only applies when the counterparty is a
 * manufacturer with a real standing-offer Buyer card (CompanyChat needs that to resolve). */
export function getOrderContact(
  order: Order,
  _viewerRole: UserRole,
): { phone?: string; whatsapp?: string; companyBuyerId?: string } {
  const phone = order.phone?.trim();
  const whatsapp = (order.whatsapp || order.phone)?.trim();
  const companyBuyerId =
    order.listingId && buyers.some((b) => b.id === order.listingId) ? order.listingId : undefined;
  return { phone, whatsapp, companyBuyerId: companyBuyerId ?? undefined };
}

export function getMyOrders(): Order[] {
  return [...orders];
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
  const order = orders.find((o) => o.id === id);
  if (!order) return;
  try {
    if (status === 'accepted') {
      await ordersApi.acceptOrder(id);
    } else if (status === 'completed') {
      await ordersApi.completeOrder(id);
    } else if (status === 'cancelled') {
      if (order.side === 'sell' && order.status === 'pending') {
        await ordersApi.rejectOrder(id);
      } else {
        await ordersApi.cancelOrder(id);
      }
    }
  } catch (err) {
    Alert.alert('Could not update order', errorMessage(err));
  } finally {
    await hydrateOrders();
  }
}

export async function hydrateOrders(): Promise<void> {
  try {
    const page = await ordersApi.myOrders(0, 100);
    orders = page.content.map(orderFromApi);
  } catch {
    // keep whatever was cached before
  }
}

/** @deprecated use getBuyerById/getBuyersForGrade — kept for older imports. A live getter, not a
 * snapshot, since `buyers` is reassigned wholesale on each hydrateManufacturers() call. */
export function getAllBuyers(): Buyer[] {
  return [...buyers];
}
