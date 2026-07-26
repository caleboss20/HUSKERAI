package com.huskerai.backend.marketplace.dto;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.marketplace.Listing;
import com.huskerai.backend.marketplace.ListingStatus;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.UUID;

public record ListingResponse(
    UUID id,
    UUID farmerId,
    String farmerName,
    String region,
    HuskGrade grade,
    BigDecimal quantityKg,
    BigDecimal pricePerKg,
    BigDecimal totalAskingPrice,
    BigDecimal estimatedValue,
    ListingStatus status,
    Instant createdAt) {

  public static ListingResponse from(Listing listing) {
    BigDecimal totalAskingPrice =
        listing.getQuantityKg().multiply(listing.getPricePerKg()).setScale(2, RoundingMode.HALF_UP);
    return new ListingResponse(
        listing.getId(),
        listing.getFarmer().getId(),
        listing.getFarmer().getFullName(),
        listing.getRegion(),
        listing.getGrade(),
        listing.getQuantityKg(),
        listing.getPricePerKg(),
        totalAskingPrice,
        listing.getEstimatedValue(),
        listing.getStatus(),
        listing.getCreatedAt());
  }
}
