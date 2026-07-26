package com.huskerai.backend.marketplace.dto;

import com.huskerai.backend.common.Units;
import com.huskerai.backend.marketplace.Order;
import com.huskerai.backend.marketplace.OrderStatus;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.UUID;

public record OrderResponse(
    UUID id,
    UUID listingId,
    UUID buyerId,
    String buyerName,
    UUID sellerId,
    String sellerName,
    Integer quantityBags,
    BigDecimal agreedPricePerBagGhs,
    BigDecimal totalPrice,
    OrderStatus status,
    String message,
    String viewerRole,
    Instant createdAt) {

  public static OrderResponse from(Order order, UUID viewerId) {
    BigDecimal totalPrice =
        order.getQuantityKg().multiply(order.getAgreedPricePerKg()).setScale(2, RoundingMode.HALF_UP);
    Integer quantityBags =
        order.getQuantityKg().divide(Units.KG_PER_BAG, 0, RoundingMode.HALF_UP).intValue();
    BigDecimal agreedPricePerBagGhs =
        order.getAgreedPricePerKg().multiply(Units.KG_PER_BAG).setScale(2, RoundingMode.HALF_UP);
    String viewerRole = order.getBuyer().getId().equals(viewerId) ? "BUYER" : "SELLER";
    return new OrderResponse(
        order.getId(),
        order.getListing().getId(),
        order.getBuyer().getId(),
        order.getBuyer().getFullName(),
        order.getSeller().getId(),
        order.getSeller().getFullName(),
        quantityBags,
        agreedPricePerBagGhs,
        totalPrice,
        order.getStatus(),
        order.getMessage(),
        viewerRole,
        order.getCreatedAt());
  }
}
