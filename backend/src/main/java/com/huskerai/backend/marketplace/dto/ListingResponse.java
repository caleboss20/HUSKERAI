package com.huskerai.backend.marketplace.dto;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.common.Units;
import com.huskerai.backend.marketplace.Listing;
import com.huskerai.backend.marketplace.ListingDirection;
import com.huskerai.backend.marketplace.ListingKind;
import com.huskerai.backend.marketplace.ListingStatus;
import com.huskerai.backend.user.UserProfile;
import com.huskerai.backend.user.UserRole;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

public record ListingResponse(
    UUID id,
    UUID ownerId,
    String ownerName,
    UserRole ownerRole,
    String ownerPhone,
    String ownerWhatsapp,
    boolean ownerVerified,
    String region,
    ListingDirection direction,
    ListingKind kind,
    String title,
    HuskGrade grade,
    String productType,
    Integer quantityBags,
    /** The scan's own AI weight estimate, for buyer transparency alongside the declared bag
     * count - null unless this listing is sourced from a scan (SELLING+RAW_HUSK). */
    BigDecimal estimatedFreshWeightKg,
    /** When the grade was verified by a scan - null unless sourced from a scan. */
    Instant gradeVerifiedAt,
    /** True once {@code gradeVerifiedAt} is older than the configured staleness threshold - null
     * (not applicable) for listings with no scan behind them. */
    Boolean gradeStale,
    BigDecimal pricePerBagGhs,
    BigDecimal totalAskingPrice,
    BigDecimal estimatedValue,
    ListingStatus status,
    Instant createdAt) {

  /** {@code ownerProfile} may be null (no profile yet) - contact fields are hidden either way
   * when {@code showContactOnMarket} is off, matching {@code ManufacturerSummaryResponse}. */
  public static ListingResponse from(Listing listing, UserProfile ownerProfile, int gradeStaleAfterDays) {
    Integer quantityBags =
        listing.getQuantityKg() == null
            ? null
            : listing
                .getQuantityKg()
                .divide(Units.KG_PER_BAG, 0, RoundingMode.HALF_UP)
                .intValue();
    BigDecimal pricePerBagGhs =
        listing.getPricePerKg().multiply(Units.KG_PER_BAG).setScale(2, RoundingMode.HALF_UP);
    BigDecimal totalAskingPrice =
        listing.getQuantityKg() == null
            ? null
            : listing.getQuantityKg().multiply(listing.getPricePerKg()).setScale(2, RoundingMode.HALF_UP);
    boolean showContact = ownerProfile == null || ownerProfile.isShowContactOnMarket();

    BigDecimal estimatedFreshWeightKg =
        listing.getScan() != null ? listing.getScan().getFreshWeightKg() : null;
    Instant gradeVerifiedAt = listing.getScan() != null ? listing.getScan().getCreatedAt() : null;
    Boolean gradeStale =
        gradeVerifiedAt == null
            ? null
            : gradeVerifiedAt.isBefore(Instant.now().minus(gradeStaleAfterDays, ChronoUnit.DAYS));

    return new ListingResponse(
        listing.getId(),
        listing.getOwner().getId(),
        listing.getOwner().getFullName(),
        listing.getOwner().getRole(),
        showContact && ownerProfile != null ? ownerProfile.getPhone() : null,
        showContact && ownerProfile != null ? ownerProfile.getWhatsapp() : null,
        ownerProfile != null && ownerProfile.getGhanaCardImageKey() != null,
        listing.getRegion(),
        listing.getDirection(),
        listing.getKind(),
        listing.getTitle(),
        listing.getGrade(),
        listing.getProductType(),
        quantityBags,
        estimatedFreshWeightKg,
        gradeVerifiedAt,
        gradeStale,
        pricePerBagGhs,
        totalAskingPrice,
        listing.getEstimatedValue(),
        listing.getStatus(),
        listing.getCreatedAt());
  }
}
