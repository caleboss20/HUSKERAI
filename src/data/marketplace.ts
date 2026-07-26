import AsyncStorage from '@react-native-async-storage/async-storage';
import type { EndBuyerCategory, UserRole } from '../types';
import { listingMatchesEndBuyer } from './endBuyerCategories';

const USER_LISTINGS_KEY = '@husker/userListings';
const ORDERS_KEY = '@husker/orders';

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

/** Manufacturer profile — farmers sell husks to these */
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
  /** Bags available (farmer husk listings) — set via AI bag estimate + stepper */
  quantityBags?: number;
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
};

const IMG_HUSK = require('../../assets/images/myhusk.png');
const IMG_HUSK2 = require('../../assets/images/myhusk2.png');
const IMG_HUSK3 = require('../../assets/images/myhusk3.png');
const IMG_HUSK4 = require('../../assets/images/tip-dry-husks.png');
const IMG_PLANT = require('../../assets/images/manufacturer-plant.png');
const IMG_DRYING = require('../../assets/images/manufacturer-husk-drying.png');
const IMG_FEED = require('../../assets/images/cocoa-bag-thumb.png');
const IMG_WAREHOUSE = require('../../assets/images/industry-cocoa-warehouse.png');
const IMG_WAREHOUSE2 = require('../../assets/images/industry-warehouse-bags.png');
const IMG_MFG = require('../../assets/images/role-manufacturer.png');
const IMG_KOA = require('../../assets/images/koa-facility.png');
const IMG_OFI = require('../../assets/images/ofi-facility.png');
const IMG_OFI_AERIAL = require('../../assets/images/ofi-campus-aerial.png');
const IMG_HUSK_TECH = require('../../assets/images/husk-technologies.png');
const IMG_CRIG = require('../../assets/images/crig-facility.png');
const IMG_CARBONEERS = require('../../assets/images/carboneers-facility.png');
const IMG_OPC = require('../../assets/images/opc-fertilizer.png');

/** Ghana companies & groups that upcycle cocoa pod husks — farmer Market */
export const BUYERS: Buyer[] = [
  {
    id: 'm6',
    name: 'ofi (Olam Food Ingredients)',
    title: 'Cocoa biochar pilot · Dankwa, Central Ghana',
    location: 'Dankwa, Central Region',
    address: 'ofi Ghana — biochar pilot, Dankwa County, Central Province',
    phone: '0302778899',
    whatsapp: '0302778899',
    hours: '8am–5pm Mon–Fri',
    rating: 4.8,
    offer: 'GHS 46',
    offerGhs: 46,
    marketRate: 'GHS 41',
    unit: 'Per bag',
    verified: true,
    nearby: true,
    image: IMG_OFI,
    heroImage: IMG_OFI_AERIAL,
    about:
      'ofi (olam food ingredients) is an Olam Group operating company supplying natural food and beverage ingredients — cocoa, coffee, dairy, nuts, and spices — with farm-gate origination and manufacturing worldwide. In Ghana it is also a licensed cocoa buyer and cashew exporter. Husk use: with LOTTE, Fuji Oil, and MC Agri Alliance, ofi launched its first cocoa biochar pilot in Dankwa County (Central Province) for the 2024/25 season. Discarded cocoa pod husks are converted in biochar cone machines; biochar locks carbon that would otherwise be released by decomposition and is applied on farms to improve soil fertility, structure, and erosion control under ofi’s Cocoa Compass / 2050 Net Zero programme. (Factory biomass boilers elsewhere use cocoa shells — a processing by-product — not farm husks.)',
    categories: [
      { key: 'biochar', label: 'Biochar', icon: 'flame-outline' },
      { key: 'cocoa', label: 'Cocoa', icon: 'basket-outline' },
      { key: 'soil', label: 'Soil', icon: 'leaf-outline' },
      { key: 'climate', label: 'Net Zero', icon: 'water-outline' },
    ],
  },
  {
    id: 'm1',
    name: 'Koa Impact',
    title: 'Cocoa pulp upcycling · husk-to-biochar pilot',
    location: 'Ghana (partner farms)',
    address: 'Koa Impact — pulp facility & partner farms, Ghana',
    phone: '0244001122',
    whatsapp: '0244001122',
    hours: '8am–5pm Mon–Fri',
    rating: 4.9,
    offer: 'GHS 48',
    offerGhs: 48,
    marketRate: 'GHS 42',
    unit: 'Per bag',
    verified: true,
    nearby: true,
    image: IMG_KOA,
    heroImage: IMG_KOA,
    about:
      'Swiss–Ghanaian cocoa-fruit upcycler operating in Ghana since 2017. Core business: processing cocoa pulp (capacity ~300 tons from up to 2,000 partner farmers). Under the Swiss Platform for Sustainable Cocoa (Kakaoplattform) “Valorisation of cocoa pod husk to be used as biochar” project, Koa pilots turning 1–3 tons of fresh pod husk per farmer into biochar with mid-tech pyrolysis, then mixes it with fertiliser and returns it to farm soils to sequester carbon and lift yields.',
    categories: [
      { key: 'biochar', label: 'Biochar', icon: 'flame-outline' },
      { key: 'pulp', label: 'Pulp', icon: 'water-outline' },
      { key: 'farmers', label: 'Farmers', icon: 'basket-outline' },
      { key: 'soil', label: 'Soil', icon: 'leaf-outline' },
    ],
  },
  {
    id: 'm2',
    name: 'Asaase Pa Food Systems',
    title: 'Biochar production · soil amendment for farmers',
    location: 'Central Region, Ghana',
    address: 'Asaase Pa Food Systems Limited — biochar centres, Ghana',
    phone: '0208112233',
    whatsapp: '0208112233',
    hours: '8am–6pm Mon–Sat',
    rating: 4.8,
    offer: 'GHS 44',
    offerGhs: 44,
    marketRate: 'GHS 40',
    unit: 'Per bag',
    verified: true,
    nearby: true,
    image: IMG_WAREHOUSE2,
    heroImage: IMG_WAREHOUSE2,
    about:
      'Rural farm-service centre set up with Solidaridad support (2020). With Tachibana International Ghana and Planboo, converts cocoa pod processing waste into biochar. Biochar is supplied free to hundreds of farmers to balance soil pH, improve aeration and water retention, hold nutrients, and sequester carbon. Carbon removals are sold via European markets; Asaase Pa has opened multiple production centres and aims to scale further across Ghana’s cocoa landscapes.',
    categories: [
      { key: 'biochar', label: 'Biochar', icon: 'flame-outline' },
      { key: 'soil', label: 'Soil', icon: 'leaf-outline' },
      { key: 'carbon', label: 'Carbon', icon: 'water-outline' },
      { key: 'farmers', label: 'Farmers', icon: 'basket-outline' },
    ],
  },
  {
    id: 'm3',
    name: 'MorePlex Company Ltd',
    title: 'Cocoa-husk potash · cosmetics & cleaners',
    location: 'Ashanti Bekwai, Ashanti Region',
    address: 'MorePlex Company Limited — Ashanti Bekwai, Ashanti Region, Ghana',
    phone: '0547001122',
    whatsapp: '0547001122',
    hours: '8am–5pm Mon–Fri',
    rating: 4.6,
    offer: 'GHS 40',
    offerGhs: 40,
    marketRate: 'GHS 36',
    unit: 'Per bag',
    verified: true,
    nearby: false,
    image: IMG_MFG,
    heroImage: IMG_PLANT,
    about:
      'Ghanaian social venture and manufacturer founded in 2018 by Prince Baffour Agyei; headquartered in Ashanti Bekwai, Ashanti Region. Produces eco-friendly cosmetics, organic skincare, and household cleaning products using agricultural waste — notably cocoa pod husk potash. Supported through the Ghana Climate Innovation Centre (GhaCIC) Green Business Competition programme for MSMEs.',
    categories: [
      { key: 'potash', label: 'Potash', icon: 'flame-outline' },
      { key: 'cosmetics', label: 'Cosmetics', icon: 'water-outline' },
      { key: 'skincare', label: 'Skincare', icon: 'leaf-outline' },
      { key: 'cleaners', label: 'Cleaners', icon: 'basket-outline' },
    ],
  },
  {
    id: 'm4',
    name: 'Organic Potash Corporation',
    title: 'Food-grade potassium carbonate from husk ash',
    location: 'Takoradi–Sekondi, Western',
    address: 'Organic Potash Corporation — Takoradi–Sekondi, Ghana',
    phone: '0276334455',
    whatsapp: '0276334455',
    hours: '8am–5pm Mon–Fri',
    rating: 4.7,
    offer: 'GHS 42',
    offerGhs: 42,
    marketRate: 'GHS 38',
    unit: 'Per bag',
    verified: true,
    nearby: false,
    image: IMG_OPC,
    heroImage: IMG_OPC,
    about:
      'Canadian company licensing patented process invented by Dr. Martin Yeboah Woode (KNUST). Targets a Ghana production base near Takoradi–Sekondi: cocoa husks are burned in specialised kilns; the ash is refined into +99% pure food-grade potassium carbonate (verified by SGS and Intertek) for industrial and agricultural markets. Model also supports women collecting and selling husk ash.',
    categories: [
      { key: 'potash', label: 'K₂CO₃', icon: 'flame-outline' },
      { key: 'industrial', label: 'Industrial', icon: 'cube-outline' },
      { key: 'ash', label: 'Husk ash', icon: 'basket-outline' },
      { key: 'foodgrade', label: 'Food-grade', icon: 'leaf-outline' },
    ],
  },
  {
    id: 'm5',
    name: 'Husk Technologies',
    title: 'Lithium-powered cocoa pod-breaking machines',
    location: 'Ghana',
    address: 'Husk Technologies — husktech.net, Ghana',
    phone: '0249910999',
    whatsapp: '0249910999',
    hours: '8am–5pm Mon–Fri',
    rating: 4.5,
    offer: 'GHS 35',
    offerGhs: 35,
    marketRate: 'GHS 32',
    unit: 'Per bag',
    verified: true,
    nearby: false,
    image: IMG_HUSK_TECH,
    heroImage: IMG_HUSK_TECH,
    about:
      'Ghanaian agritech founded by Nii Arday Ardayfio. Builds mobile, lithium-battery cocoa pod-breaking machines (Gen 3) that open pods and separate beans from husk and placenta — up to ~7,200 pods/hour. Machines travel to farms (tricycle-ready) to cut knife injuries and manual labour. Rental and cooperative ownership models feed cleaner husk streams into upcycling supply chains; not a husk processor itself.',
    categories: [
      { key: 'machinery', label: 'Pod-breaker', icon: 'cube-outline' },
      { key: 'rental', label: 'Rental', icon: 'basket-outline' },
      { key: 'farms', label: 'On-farm', icon: 'leaf-outline' },
      { key: 'safety', label: 'Safety', icon: 'flame-outline' },
    ],
  },
  {
    id: 'm7',
    name: 'Carboneers & atmosfair',
    title: 'Hooded Earth Kilns · biochar carbon removal',
    location: 'Volta, Oti & Ashanti',
    address: 'Carboneers × atmosfair — distributed biochar, rural Ghana',
    phone: '0244990011',
    whatsapp: '0244990011',
    hours: '8am–5pm Mon–Fri',
    rating: 4.6,
    offer: 'GHS 39',
    offerGhs: 39,
    marketRate: 'GHS 34',
    unit: 'Per bag',
    verified: true,
    nearby: false,
    image: IMG_CARBONEERS,
    heroImage: IMG_CARBONEERS,
    about:
      'atmosfair finances distributed biochar production with Carboneers as on-ground partner. Steel hoods turn soil pits into “Earth Kilns” for small-scale pyrolysis; ~300 farmer groups (further kilns planned) convert cocoa pods, cassava, and other crop residues into biochar for soil and verified carbon-removal credits. Operations span Volta, Oti, Ashanti and expanding regions; Carboneers tracks removals with digital MRV under C-Sink / related standards.',
    categories: [
      { key: 'biochar', label: 'Biochar', icon: 'flame-outline' },
      { key: 'carbon', label: 'C-removal', icon: 'water-outline' },
      { key: 'kilns', label: 'Earth Kilns', icon: 'cube-outline' },
      { key: 'farmers', label: 'Farmers', icon: 'leaf-outline' },
    ],
  },
  {
    id: 'm8',
    name: 'McHan Cosmetics',
    title: 'Cocoa potash · natural cosmetics',
    location: 'Sefwi Wiawso, Western North',
    address: 'McHan Cosmetics / McHan Organics — Sefwi Wiawso, Ghana',
    phone: '0244556677',
    whatsapp: '0244556677',
    hours: '8am–5pm Mon–Fri',
    rating: 4.5,
    offer: 'GHS 36',
    offerGhs: 36,
    marketRate: 'GHS 32',
    unit: 'Per bag',
    verified: true,
    nearby: true,
    image: IMG_MFG,
    heroImage: IMG_WAREHOUSE2,
    about:
      'McHan Organics / McHan Cosmetics (co-founded by Hannah Appiah) recycles cocoa pod husks into cocoa potash and eco-friendly cosmetic ingredients and products. Works with smallholder farmers — many women — so discarded husks become skincare inputs and secondary farm income rather than field waste.',
    categories: [
      { key: 'potash', label: 'Potash', icon: 'flame-outline' },
      { key: 'cosmetics', label: 'Cosmetics', icon: 'water-outline' },
      { key: 'farmers', label: 'Farmers', icon: 'basket-outline' },
      { key: 'women', label: 'Women', icon: 'leaf-outline' },
    ],
  },
  {
    id: 'm9',
    name: 'SkinVive Ghana',
    title: 'Cocoa-waste natural skincare',
    location: 'Ghana',
    address: 'SkinVive — Esther Kyerewaa Twumasi, Ghana',
    phone: '0244889900',
    whatsapp: '0244889900',
    hours: '8am–5pm Mon–Sat',
    rating: 4.5,
    offer: 'GHS 34',
    offerGhs: 34,
    marketRate: 'GHS 30',
    unit: 'Per bag',
    verified: true,
    nearby: true,
    image: IMG_WAREHOUSE2,
    heroImage: IMG_MFG,
    about:
      'Founded by Esther Kyerewaa Twumasi. Circular skincare brand that converts cocoa pod husk waste into natural, chemical-free beauty products, creating extra income for cocoa farmers — especially women — while reducing on-farm husk disposal.',
    categories: [
      { key: 'skincare', label: 'Skincare', icon: 'water-outline' },
      { key: 'husk', label: 'Husk waste', icon: 'flame-outline' },
      { key: 'women', label: 'Women', icon: 'basket-outline' },
      { key: 'circular', label: 'Circular', icon: 'leaf-outline' },
    ],
  },
  {
    id: 'm10',
    name: 'CRIG New Products Unit',
    title: 'Husk potash · Alata Samina R&D (COCOBOD)',
    location: 'Akim Tafo, Eastern Region',
    address: 'Cocoa Research Institute of Ghana (CRIG), Akim Tafo',
    phone: '0277400122',
    whatsapp: '0277400122',
    hours: '8am–4pm Mon–Fri',
    rating: 4.7,
    offer: 'GHS 30',
    offerGhs: 30,
    marketRate: 'GHS 28',
    unit: 'Per bag',
    verified: true,
    nearby: false,
    image: IMG_CRIG,
    heroImage: IMG_CRIG,
    about:
      'COCOBOD research institute at Akim Tafo. Its New Products Development Unit researches value from pod husk, pulp, and other wastes. Documented husk use: burn dried husks for potash (alkali) used in local soft soap / Alata Samina; CRIG reformulated cocoa-butter and shea moisturising soaps, liquid soap, and related products that have passed Ghana Standards Authority assessment and FDA registration. Seeks commercial partners to market by-products — not primarily a farm husk buyer.',
    categories: [
      { key: 'research', label: 'R&D', icon: 'cube-outline' },
      { key: 'soap', label: 'Soap', icon: 'water-outline' },
      { key: 'potash', label: 'Potash', icon: 'flame-outline' },
      { key: 'cocobod', label: 'COCOBOD', icon: 'leaf-outline' },
    ],
  },
];

let listings: Listing[] = [
  {
    id: 'l1',
    kind: 'raw_husk',
    sellerRole: 'farmer',
    sellerId: 'f1',
    sellerName: 'Kwame Mensah',
    title: 'Grade A fresh husks',
    productType: 'Raw husk',
    grade: 'A',
    priceGhs: 50,
    marketRateGhs: 48,
    unit: 'Per bag',
    location: 'Ashanti, Ghana',
    phone: '0244111222',
    whatsapp: '0244111222',
    rating: 4.7,
    verified: true,
    nearby: true,
    image: IMG_HUSK,
    about: 'Fresh Grade A cocoa husks ready for feed mills.',
  },
  {
    id: 'l2',
    kind: 'raw_husk',
    sellerRole: 'farmer',
    sellerId: 'f2',
    sellerName: 'Ama Boateng',
    title: 'Grade B husk bags',
    productType: 'Raw husk',
    grade: 'B',
    priceGhs: 38,
    marketRateGhs: 40,
    unit: 'Per bag',
    location: 'Western, Ghana',
    phone: '0208333444',
    whatsapp: '0208333444',
    rating: 4.4,
    verified: true,
    nearby: false,
    image: IMG_HUSK2,
    about: 'Grade B husks — solid for mixed feed buyers.',
  },
  {
    id: 'l3',
    kind: 'processed',
    sellerRole: 'manufacturer',
    sellerId: 'm1',
    sellerName: 'Koa Impact',
    title: 'Farm biochar bags',
    productType: 'Biochar',
    priceGhs: 120,
    marketRateGhs: 135,
    unit: 'Per bag',
    location: 'Eastern Region, Ghana',
    phone: '0244001122',
    whatsapp: '0244001122',
    rating: 4.9,
    verified: true,
    nearby: true,
    image: IMG_KOA,
    about: 'Climate-smart biochar made from upcycled cocoa pod husks.',
  },
  {
    id: 'l4',
    kind: 'processed',
    sellerRole: 'manufacturer',
    sellerId: 'm3',
    sellerName: 'MorePlex Company Ltd',
    title: 'Organic potash soap base',
    productType: 'Potash / soap',
    priceGhs: 85,
    marketRateGhs: 90,
    unit: 'Per bag',
    location: 'Greater Accra, Ghana',
    phone: '0547001122',
    whatsapp: '0547001122',
    rating: 4.6,
    verified: true,
    nearby: false,
    image: IMG_MFG,
    about: 'Potash from cocoa husks for organic soaps and household cleaners.',
  },
  {
    id: 'l5',
    kind: 'processed',
    sellerRole: 'manufacturer',
    sellerId: 'm4',
    sellerName: 'Organic Potash Corporation',
    title: 'Industrial potash bags',
    productType: 'Potash',
    priceGhs: 110,
    marketRateGhs: 118,
    unit: 'Per bag',
    location: 'Takoradi–Sekondi, Western',
    phone: '0276334455',
    whatsapp: '0276334455',
    rating: 4.7,
    verified: true,
    nearby: true,
    image: IMG_WAREHOUSE2,
    about: 'Industrial-grade potassium carbonate from cocoa pod husks.',
  },
];

let orders: Order[] = [
  {
    id: 'o_demo1',
    listingId: null,
    buyerId: 'm1',
    counterpartyName: 'Koa Impact',
    requesterName: 'Kwame Mensah',
    requesterPhone: '0244111222',
    phone: '0244556789',
    whatsapp: '0244556789',
    title: 'Grade A husk sale',
    tag: 'Raw husk',
    location: 'Kumasi, Ashanti',
    rating: 4.8,
    quantity: 12,
    grade: 'A',
    unitPriceGhs: 55,
    totalGhs: 660,
    status: 'pending',
    side: 'sell',
    image: IMG_HUSK,
    createdAt: Date.now() - 1000 * 60 * 60 * 2,
  },
  {
    id: 'o_demo2',
    listingId: 'l3',
    buyerId: null,
    counterpartyName: 'Koa Impact',
    phone: '0244556789',
    whatsapp: '0244556789',
    title: 'Farm biochar bags',
    tag: 'Biochar',
    location: 'Eastern Region, Ghana',
    rating: 4.9,
    quantity: 5,
    grade: null,
    unitPriceGhs: 120,
    totalGhs: 600,
    status: 'accepted',
    side: 'buy',
    image: IMG_KOA,
  },
  {
    id: 'o_demo3',
    listingId: 'l4',
    buyerId: null,
    counterpartyName: 'MorePlex Company Ltd',
    phone: '0547001122',
    whatsapp: '0547001122',
    title: 'Farm biochar bags',
    tag: 'Biochar',
    location: 'Tarkwa, Western',
    rating: 4.9,
    quantity: 3,
    grade: null,
    unitPriceGhs: 85,
    totalGhs: 255,
    status: 'completed',
    side: 'buy',
    image: IMG_HUSK3,
    createdAt: Date.now() - 1000 * 60 * 60 * 24 * 5,
  },
  {
    id: 'o_demo4',
    listingId: null,
    buyerId: 'm2',
    counterpartyName: 'Asaase Pa Food Systems',
    requesterName: 'Ama Boateng',
    requesterPhone: '0208333444',
    phone: '0208112233',
    whatsapp: '0208112233',
    title: 'Grade B husk sale',
    tag: 'Raw husk',
    location: 'Tema, Greater Accra',
    rating: 4.6,
    quantity: 8,
    grade: 'B',
    unitPriceGhs: 42,
    totalGhs: 336,
    status: 'cancelled',
    side: 'sell',
    image: IMG_HUSK2,
    createdAt: Date.now() - 1000 * 60 * 60 * 24 * 8,
  },
];
let listingSeq = 6;
let orderSeq = 10;

export function getBuyerById(id: string): Buyer | undefined {
  return BUYERS.find((b) => b.id === id);
}

/** Manufacturers matched to a scanned husk grade */
export function getBuyersForGrade(grade: 'A' | 'B' | 'C'): Buyer[] {
  const prefer =
    grade === 'A' ? 'gradeA' : grade === 'B' ? 'gradeB' : ('biochar' as const);

  const primary = BUYERS.filter((b) =>
    b.categories.some((c) => c.key === prefer),
  );

  if (grade === 'C') {
    const compost = BUYERS.filter((b) =>
      b.categories.some((c) => c.key === 'biochar' || c.key === 'mixed'),
    );
    return compost.length > 0 ? compost : BUYERS;
  }

  // Secondary: biochar plants often take other grades in volume
  const secondary = BUYERS.filter(
    (b) =>
      !primary.includes(b) &&
      b.categories.some((c) => c.key === 'biochar' || c.key === 'mixed'),
  );

  const ranked = [...primary, ...secondary];
  return ranked.length > 0 ? ranked : BUYERS;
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
    if (tab === 'nearby') return BUYERS.filter((b) => b.nearby);
    return BUYERS;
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

export function createListing(input: {
  kind: ListingKind;
  sellerRole: Exclude<UserRole, null>;
  sellerName: string;
  title: string;
  productType: string;
  grade?: 'A' | 'B' | 'C';
  priceGhs: number;
  unit?: string;
  quantityBags?: number;
  aiPriced?: boolean;
  location?: string;
  phone?: string;
  whatsapp?: string;
  imageUri: string;
  about?: string;
}): Listing {
  const listing: Listing = {
    id: `l${listingSeq++}`,
    kind: input.kind,
    sellerRole: input.sellerRole,
    sellerId: 'me',
    sellerName: input.sellerName,
    title: input.title,
    productType: input.productType,
    grade: input.grade,
    priceGhs: input.priceGhs,
    marketRateGhs: input.priceGhs,
    unit: input.unit ?? 'Per bag',
    quantityBags: input.quantityBags,
    aiPriced: input.aiPriced,
    location: input.location ?? 'Ghana',
    phone: input.phone,
    whatsapp: input.whatsapp,
    rating: 5,
    verified: true,
    nearby: true,
    image: input.kind === 'raw_husk' ? IMG_HUSK : IMG_FEED,
    imageUri: input.imageUri,
    about: input.about ?? input.title,
    mine: true,
    status: 'active',
  };
  listings = [listing, ...listings];
  void persistUserListings();
  return listing;
}

export function updateListing(
  id: string,
  patch: Partial<
    Pick<
      Listing,
      | 'title'
      | 'productType'
      | 'grade'
      | 'priceGhs'
      | 'marketRateGhs'
      | 'quantityBags'
      | 'aiPriced'
      | 'location'
      | 'phone'
      | 'whatsapp'
      | 'imageUri'
      | 'about'
      | 'status'
    >
  >,
): Listing | undefined {
  let updated: Listing | undefined;
  listings = listings.map((l) => {
    if (l.id !== id) return l;
    updated = {
      ...l,
      ...patch,
      marketRateGhs: patch.priceGhs ?? l.marketRateGhs,
    };
    return updated;
  });
  void persistUserListings();
  return updated;
}

export function deleteListing(id: string): boolean {
  const before = listings.length;
  listings = listings.filter((l) => l.id !== id);
  void persistUserListings();
  return listings.length < before;
}

export function markListingSold(id: string): Listing | undefined {
  return updateListing(id, { status: 'sold' });
}

type StoredListing = Omit<Listing, 'image'> & { imageKind: ListingKind };

async function persistUserListings() {
  try {
    const mine = listings
      .filter((l) => l.mine && l.imageUri)
      .map(
        (l): StoredListing => ({
          id: l.id,
          kind: l.kind,
          sellerRole: l.sellerRole,
          sellerId: l.sellerId,
          sellerName: l.sellerName,
          title: l.title,
          productType: l.productType,
          grade: l.grade,
          priceGhs: l.priceGhs,
          marketRateGhs: l.marketRateGhs,
          unit: l.unit,
          quantityBags: l.quantityBags,
          aiPriced: l.aiPriced,
          location: l.location,
          phone: l.phone,
          whatsapp: l.whatsapp,
          rating: l.rating,
          verified: l.verified,
          nearby: l.nearby,
          imageUri: l.imageUri,
          about: l.about,
          mine: true,
          status: l.status ?? 'active',
          imageKind: l.kind,
        }),
      );
    await AsyncStorage.setItem(USER_LISTINGS_KEY, JSON.stringify(mine));
  } catch {
    // ignore
  }
}

/** Call once on app start so published listings survive reload */
export async function hydrateUserListings() {
  try {
    const raw = await AsyncStorage.getItem(USER_LISTINGS_KEY);
    if (!raw) return;
    const stored = JSON.parse(raw) as StoredListing[];
    if (!Array.isArray(stored) || stored.length === 0) return;

    const restored: Listing[] = stored.map((s) => ({
      id: s.id,
      kind: s.kind,
      sellerRole: s.sellerRole,
      sellerId: s.sellerId,
      sellerName: s.sellerName,
      title: s.title,
      productType: s.productType,
      grade: s.grade,
      priceGhs: s.priceGhs,
      marketRateGhs: s.marketRateGhs,
      unit: s.unit,
      quantityBags: s.quantityBags,
      aiPriced: s.aiPriced,
      location: s.location,
      phone: s.phone,
      whatsapp: s.whatsapp,
      rating: s.rating,
      verified: s.verified,
      nearby: s.nearby,
      image: s.imageKind === 'raw_husk' ? IMG_HUSK : IMG_FEED,
      imageUri: s.imageUri,
      about: s.about,
      mine: true,
      status: s.status ?? 'active',
    }));

    const existingIds = new Set(listings.map((l) => l.id));
    const fresh = restored.filter((l) => !existingIds.has(l.id));
    if (fresh.length) {
      listings = [...fresh, ...listings];
      const maxId = listings.reduce((max, l) => {
        const n = Number(String(l.id).replace(/\D/g, ''));
        return Number.isFinite(n) ? Math.max(max, n) : max;
      }, listingSeq);
      listingSeq = maxId + 1;
    }
  } catch {
    // ignore
  }
}

export function listingImageSource(listing: Listing) {
  return listing.imageUri ? { uri: listing.imageUri } : listing.image;
}

export function createOrder(input: {
  listingId: string | null;
  buyerId: string | null;
  counterpartyName: string;
  requesterName?: string;
  requesterPhone?: string;
  phone?: string;
  whatsapp?: string;
  title: string;
  quantity: number;
  grade: string | null;
  unitPriceGhs: number;
  side: 'sell' | 'buy';
  tag?: string;
  location?: string;
  rating?: number;
  image?: number;
}): Order {
  const order: Order = {
    id: `o${orderSeq++}`,
    listingId: input.listingId,
    buyerId: input.buyerId,
    counterpartyName: input.counterpartyName,
    requesterName: input.requesterName,
    requesterPhone: input.requesterPhone,
    phone: input.phone,
    whatsapp: input.whatsapp,
    title: input.title,
    tag: input.tag ?? (input.side === 'sell' ? 'Raw husk' : 'Product'),
    location: input.location ?? 'Ghana',
    rating: input.rating ?? 4.5,
    quantity: input.quantity,
    grade: input.grade,
    unitPriceGhs: input.unitPriceGhs,
    totalGhs: input.unitPriceGhs * input.quantity,
    status: 'pending',
    side: input.side,
    image: input.image ?? (input.side === 'sell' ? IMG_HUSK : IMG_FEED),
    createdAt: Date.now(),
  };
  orders = [order, ...orders];
  void persistOrders();
  return order;
}

/** Resolve Call/WhatsApp contact for an order from stored fields or linked buyer/listing. */
export function getOrderContact(
  order: Order,
  viewerRole: 'farmer' | 'manufacturer' | 'end_buyer' | null,
): { phone?: string; whatsapp?: string; companyBuyerId?: string } {
  const millId = order.buyerId?.startsWith('m') ? order.buyerId : undefined;
  const listing = order.listingId ? getListingById(order.listingId) : undefined;
  const listingMillId =
    listing?.sellerId?.startsWith('m') ? listing.sellerId : undefined;

  if (viewerRole === 'manufacturer' && order.side === 'sell') {
    const phone = order.requesterPhone?.trim();
    return { phone, whatsapp: phone };
  }

  const fromOrderPhone = order.phone?.trim();
  const fromOrderWa = (order.whatsapp || order.phone)?.trim();
  if (fromOrderPhone || fromOrderWa) {
    return {
      phone: fromOrderPhone,
      whatsapp: fromOrderWa,
      companyBuyerId: millId || listingMillId,
    };
  }

  if (millId) {
    const buyer = getBuyerById(millId);
    if (buyer) {
      return {
        phone: buyer.phone,
        whatsapp: buyer.whatsapp || buyer.phone,
        companyBuyerId: buyer.id,
      };
    }
  }

  if (listing) {
    return {
      phone: listing.phone,
      whatsapp: listing.whatsapp || listing.phone,
      companyBuyerId: listingMillId,
    };
  }

  return { companyBuyerId: millId || listingMillId };
}

export function getMyOrders(): Order[] {
  return [...orders];
}

export function updateOrderStatus(id: string, status: OrderStatus): void {
  orders = orders.map((o) => (o.id === id ? { ...o, status } : o));
  void persistOrders();
}

async function persistOrders() {
  try {
    await AsyncStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  } catch {
    // ignore
  }
}

export async function hydrateOrders() {
  try {
    const raw = await AsyncStorage.getItem(ORDERS_KEY);
    if (!raw) return;
    const stored = JSON.parse(raw) as Order[];
    if (!Array.isArray(stored) || stored.length === 0) return;
    const existing = new Set(orders.map((o) => o.id));
    const fresh = stored.filter((o) => !existing.has(o.id));
    if (fresh.length) {
      orders = [...fresh, ...orders];
      const maxId = orders.reduce((max, o) => {
        const n = Number(String(o.id).replace(/\D/g, ''));
        return Number.isFinite(n) ? Math.max(max, n) : max;
      }, orderSeq);
      orderSeq = maxId + 1;
    }
  } catch {
    // ignore
  }
}

/** @deprecated use BUYERS — kept for older imports */
export { BUYERS as MANUFACTURERS };
