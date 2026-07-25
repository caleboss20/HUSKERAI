import type { EndBuyerCategory, UserRole } from '../types';

/**
 * Capability flags for marketplace actions.
 * Derived only from role (+ end-buyer subtype when needed).
 */
export type RolePermissions = {
  /** Can list / sell raw cocoa husks */
  canSellHusks: boolean;
  /** Can list processed products (feed, biochar, …) */
  canSellProcessed: boolean;
  /** Can buy raw husks from farmers */
  canBuyHusks: boolean;
  /** Can buy processed products from manufacturers */
  canBuyProcessed: boolean;
  /** Create listing CTA allowed */
  canCreateListing: boolean;
  /** Scan husks is relevant */
  canScanHusks: boolean;
  /** Label for “again” CTA on completed/cancelled orders */
  reorderLabel: (side: 'sell' | 'buy') => string;
  /** Primary order action copy */
  orderPrimaryLabel: string;
};

const FARMER: RolePermissions = {
  canSellHusks: true,
  canSellProcessed: false,
  canBuyHusks: false,
  canBuyProcessed: false,
  canCreateListing: true,
  canScanHusks: true,
  reorderLabel: () => 'Sell again',
  orderPrimaryLabel: 'View buyers',
};

const MANUFACTURER: RolePermissions = {
  canSellHusks: false,
  canSellProcessed: true,
  canBuyHusks: true,
  canBuyProcessed: false,
  canCreateListing: true,
  canScanHusks: false,
  reorderLabel: (side) => (side === 'buy' ? 'Buy husks again' : 'List again'),
  orderPrimaryLabel: 'View market',
};

const END_BUYER: RolePermissions = {
  canSellHusks: false,
  canSellProcessed: false,
  canBuyHusks: false,
  canBuyProcessed: true,
  canCreateListing: false,
  canScanHusks: false,
  reorderLabel: () => 'Buy again',
  orderPrimaryLabel: 'Browse products',
};

/**
 * Resolve permissions for the signed-in actor.
 * `endBuyerCategory` reserved for future subtype-specific rules.
 */
export function getRolePermissions(
  role: UserRole,
  _endBuyerCategory: EndBuyerCategory = null,
): RolePermissions {
  if (role === 'manufacturer') return MANUFACTURER;
  if (role === 'end_buyer') return END_BUYER;
  if (role === 'farmer') return FARMER;
  // Default safest: no selling until role is set
  return {
    ...END_BUYER,
    canBuyProcessed: false,
    reorderLabel: () => 'Open market',
    orderPrimaryLabel: 'Open market',
  };
}

/** Whether this user should see a given order in their history */
export function canViewOrderSide(
  role: UserRole,
  side: 'sell' | 'buy',
): boolean {
  const p = getRolePermissions(role);
  if (side === 'sell') return p.canSellHusks || p.canSellProcessed;
  return p.canBuyHusks || p.canBuyProcessed;
}
