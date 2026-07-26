package com.huskerai.backend.marketplace.dto;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.user.ProductFocus;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * A manufacturer's public profile plus their currently active offers - the real replacement for
 * the mobile app's old hardcoded "Buyer" directory. Contact fields are null when the manufacturer
 * has turned off {@code showContactOnMarket}.
 */
public record ManufacturerSummaryResponse(
    UUID id,
    String businessName,
    String phone,
    String whatsapp,
    String region,
    String town,
    String address,
    boolean verified,
    ProductFocus productFocus,
    List<BuyingOffer> buyingOffers,
    List<ProductListing> products) {

  public record BuyingOffer(UUID listingId, HuskGrade grade, BigDecimal pricePerBagGhs) {}

  public record ProductListing(
      UUID listingId, String productType, BigDecimal pricePerBagGhs, Integer quantityBags) {}
}
