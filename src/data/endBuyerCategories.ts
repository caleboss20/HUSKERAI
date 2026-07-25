import type { EndBuyerCategory } from '../types';

export type EndBuyerNeed = {
  key: string;
  label: string;
  blurb: string;
};

export type EndBuyerCategoryDef = {
  id: Exclude<EndBuyerCategory, null>;
  title: string;
  blurb: string;
  /** Matches marketplace listing.productType (case-insensitive contains) */
  productKeywords: string[];
  needs: EndBuyerNeed[];
  dashboard: {
    greetingLabel: string;
    marketTitle: string;
    marketSub: string;
    marketBtn: string;
    tipsTitle: string;
  };
};

/**
 * End-buyer subtypes + what each one typically needs from manufacturers.
 * Keep productKeywords aligned with processed listing.productType values.
 */
export const END_BUYER_CATEGORIES: EndBuyerCategoryDef[] = [
  {
    id: 'poultry_farmer',
    title: 'Poultry farmer',
    blurb: 'I raise chickens, layers, or broilers',
    productKeywords: ['poultry', 'feed', 'chicken'],
    needs: [
      {
        key: 'poultry_feed',
        label: 'Poultry feed',
        blurb: 'Husk-based mash or concentrate for birds',
      },
      {
        key: 'bedding',
        label: 'Dry bedding mix',
        blurb: 'Clean dried husk for coop litter',
      },
    ],
    dashboard: {
      greetingLabel: 'Poultry farmer',
      marketTitle: 'Poultry feed nearby',
      marketSub: 'Mills listing feed blends made from graded cocoa husks.',
      marketBtn: 'Find feed',
      tipsTitle: 'For poultry farms',
    },
  },
  {
    id: 'pig_rearer',
    title: 'Pig rearer',
    blurb: 'I raise pigs for meat or breeding',
    productKeywords: ['pig', 'feed', 'swine'],
    needs: [
      {
        key: 'pig_feed',
        label: 'Pig feed',
        blurb: 'Fermented or dry husk feed for pigs',
      },
      {
        key: 'bulk_bags',
        label: 'Bulk bags',
        blurb: 'Steady supply for growing herds',
      },
    ],
    dashboard: {
      greetingLabel: 'Pig rearer',
      marketTitle: 'Pig feed nearby',
      marketSub: 'Manufacturers offering husk concentrate for pigs.',
      marketBtn: 'Find feed',
      tipsTitle: 'For pig rearers',
    },
  },
  {
    id: 'goat_sheep_rearer',
    title: 'Goat / sheep rearer',
    blurb: 'I keep goats, sheep, or small ruminants',
    productKeywords: ['feed', 'goat', 'sheep', 'ruminant'],
    needs: [
      {
        key: 'ruminant_feed',
        label: 'Ruminant feed',
        blurb: 'Husk mix suitable for goats and sheep',
      },
      {
        key: 'dry_fiber',
        label: 'Dry fiber mix',
        blurb: 'Roughage-style husk for paddocks',
      },
    ],
    dashboard: {
      greetingLabel: 'Goat / sheep rearer',
      marketTitle: 'Feed for small stock',
      marketSub: 'Processed husk feed for goats and sheep.',
      marketBtn: 'Browse feed',
      tipsTitle: 'For small stock',
    },
  },
  {
    id: 'fish_farmer',
    title: 'Fish farmer',
    blurb: 'I run a pond or cage fish farm',
    productKeywords: ['fish', 'feed', 'aqua'],
    needs: [
      {
        key: 'fish_feed',
        label: 'Fish feed blend',
        blurb: 'Fine husk-based feed for ponds',
      },
      {
        key: 'low_ash',
        label: 'Low-ash grade',
        blurb: 'Cleaner processed product for water quality',
      },
    ],
    dashboard: {
      greetingLabel: 'Fish farmer',
      marketTitle: 'Aqua feed nearby',
      marketSub: 'Processed products mills can supply for fish farms.',
      marketBtn: 'Find feed',
      tipsTitle: 'For fish farms',
    },
  },
  {
    id: 'crop_gardener',
    title: 'Crop / garden grower',
    blurb: 'I use biochar or compost on crops',
    productKeywords: ['biochar', 'compost', 'soil'],
    needs: [
      {
        key: 'biochar',
        label: 'Biochar bags',
        blurb: 'Soil improver made from cocoa husks',
      },
      {
        key: 'compost',
        label: 'Compost blend',
        blurb: 'Ready mulch or compost for beds',
      },
    ],
    dashboard: {
      greetingLabel: 'Crop grower',
      marketTitle: 'Biochar & compost',
      marketSub: 'Soil products from husk manufacturers near you.',
      marketBtn: 'Find biochar',
      tipsTitle: 'For crop growers',
    },
  },
  {
    id: 'other_buyer',
    title: 'Other buyer',
    blurb: 'I buy processed husk products for another use',
    productKeywords: ['feed', 'biochar', 'product'],
    needs: [
      {
        key: 'any_processed',
        label: 'Processed products',
        blurb: 'Feed, biochar, or other husk outputs',
      },
      {
        key: 'bulk',
        label: 'Bulk lots',
        blurb: 'Larger bags when available',
      },
    ],
    dashboard: {
      greetingLabel: 'End buyer',
      marketTitle: 'Processed products',
      marketSub: 'Browse feed, biochar, and other husk products.',
      marketBtn: 'Browse',
      tipsTitle: 'Buying tips',
    },
  },
];

export function getEndBuyerCategory(
  id: EndBuyerCategory | null,
): EndBuyerCategoryDef | undefined {
  if (!id) return undefined;
  return END_BUYER_CATEGORIES.find((c) => c.id === id);
}

export function listingMatchesEndBuyer(
  productType: string,
  title: string,
  categoryId: EndBuyerCategory | null,
): boolean {
  const def = getEndBuyerCategory(categoryId);
  if (!def) return true;
  const hay = `${productType} ${title}`.toLowerCase();
  return def.productKeywords.some((k) => hay.includes(k.toLowerCase()));
}
