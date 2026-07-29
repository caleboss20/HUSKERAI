package com.huskerai.backend.marketplace.dto;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.common.Units;
import com.huskerai.backend.marketplace.Listing;
import com.huskerai.backend.marketplace.ListingKind;
import com.huskerai.backend.marketplace.Order;
import com.huskerai.backend.marketplace.OrderStatus;
import com.huskerai.backend.user.UserProfile;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.UUID;

public record OrderResponse(
    UUID id,
    UUID listingId,
    String listingTitle,
    ListingKind listingKind,
    HuskGrade listingGrade,
    String listingProductType,
    /** The scan's own AI weight estimate behind the listing - null unless sourced from a scan. */
    BigDecimal listingEstimatedFreshWeightKg,
    UUID buyerId,
    String buyerName,
    String buyerPhone,
    String buyerWhatsapp,
    UUID sellerId,
    String sellerName,
    String sellerPhone,
    String sellerWhatsapp,
    Integer quantityBags,
    BigDecimal agreedPricePerBagGhs,
    BigDecimal totalPrice,
    OrderStatus status,
    String message,
    String viewerRole,
    Instant createdAt) {

  /**
   * {@code buyerProfile}/{@code sellerProfile} may be null (no profile yet). Unlike public listing
   * browsing, contact info here isn't gated by {@code showContactOnMarket} - once an order exists
   * the two parties are already in a private transaction and need to coordinate pickup/payment,
   * which is a narrower audience than "anyone browsing the market".
   */
  public static OrderResponse from(
      Order order, UUID viewerId, UserProfile buyerProfile, UserProfile sellerProfile) {
    BigDecimal totalPrice =
        order.getQuantityKg().multiply(order.getAgreedPricePerKg()).setScale(2, RoundingMode.HALF_UP);
    Integer quantityBags =
        order.getQuantityKg().divide(Units.KG_PER_BAG, 0, RoundingMode.HALF_UP).intValue();
    BigDecimal agreedPricePerBagGhs =
        order.getAgreedPricePerKg().multiply(Units.KG_PER_BAG).setScale(2, RoundingMode.HALF_UP);
    String viewerRole = order.getBuyer().getId().equals(viewerId) ? "BUYER" : "SELLER";
    Listing listing = order.getListing();
    return new OrderResponse(
        order.getId(),
        listing.getId(),
        listing.getTitle(),
        listing.getKind(),
        listing.getGrade(),
        listing.getProductType(),
        listing.getScan() != null ? listing.getScan().getFreshWeightKg() : null,
        order.getBuyer().getId(),
        order.getBuyer().getFullName(),
        buyerProfile != null ? buyerProfile.getPhone() : null,
        buyerProfile != null ? buyerProfile.getWhatsapp() : null,
        order.getSeller().getId(),
        order.getSeller().getFullName(),
        sellerProfile != null ? sellerProfile.getPhone() : null,
        sellerProfile != null ? sellerProfile.getWhatsapp() : null,
        quantityBags,
        agreedPricePerBagGhs,
        totalPrice,
        order.getStatus(),
        order.getMessage(),
        viewerRole,
        order.getCreatedAt());
  }
}
