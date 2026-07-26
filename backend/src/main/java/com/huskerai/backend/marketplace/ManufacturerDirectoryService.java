package com.huskerai.backend.marketplace;

import com.huskerai.backend.common.Units;
import com.huskerai.backend.common.exception.ResourceNotFoundException;
import com.huskerai.backend.marketplace.dto.ManufacturerSummaryResponse;
import com.huskerai.backend.marketplace.dto.ManufacturerSummaryResponse.BuyingOffer;
import com.huskerai.backend.marketplace.dto.ManufacturerSummaryResponse.ProductListing;
import com.huskerai.backend.user.User;
import com.huskerai.backend.user.UserProfile;
import com.huskerai.backend.user.UserProfileRepository;
import com.huskerai.backend.user.UserRepository;
import com.huskerai.backend.user.UserRole;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Real registered manufacturer accounts and their active listings, replacing the mobile app's old
 * hardcoded "Buyer" array. Assembled with one extra query per manufacturer per listing-kind rather
 * than a single complex join - acceptable at this scale, and simpler to reason about.
 */
@Service
@RequiredArgsConstructor
public class ManufacturerDirectoryService {

  private final UserRepository userRepository;
  private final UserProfileRepository userProfileRepository;
  private final ListingRepository listingRepository;

  @Transactional(readOnly = true)
  public Page<ManufacturerSummaryResponse> list(Pageable pageable) {
    return userRepository.findByRole(UserRole.MANUFACTURER, pageable).map(this::toSummary);
  }

  @Transactional(readOnly = true)
  public ManufacturerSummaryResponse get(UUID id) {
    User manufacturer =
        userRepository
            .findById(id)
            .filter(u -> u.getRole() == UserRole.MANUFACTURER)
            .orElseThrow(() -> ResourceNotFoundException.of("Manufacturer", id));
    return toSummary(manufacturer);
  }

  private ManufacturerSummaryResponse toSummary(User manufacturer) {
    UserProfile profile = userProfileRepository.findByUser_Id(manufacturer.getId()).orElse(null);
    boolean showContact = profile == null || profile.isShowContactOnMarket();

    var buyingOffers =
        listingRepository
            .findByOwner_IdAndDirectionAndKindAndStatusOrderByCreatedAtDesc(
                manufacturer.getId(),
                ListingDirection.BUYING,
                ListingKind.RAW_HUSK,
                ListingStatus.LISTED,
                Pageable.unpaged())
            .map(l -> new BuyingOffer(l.getId(), l.getGrade(), pricePerBag(l)))
            .toList();

    var products =
        listingRepository
            .findByOwner_IdAndDirectionAndKindAndStatusOrderByCreatedAtDesc(
                manufacturer.getId(),
                ListingDirection.SELLING,
                ListingKind.PROCESSED,
                ListingStatus.LISTED,
                Pageable.unpaged())
            .map(
                l ->
                    new ProductListing(
                        l.getId(),
                        l.getProductType(),
                        pricePerBag(l),
                        l.getQuantityKg() == null
                            ? null
                            : l.getQuantityKg().divide(Units.KG_PER_BAG, 0, RoundingMode.HALF_UP).intValue()))
            .toList();

    return new ManufacturerSummaryResponse(
        manufacturer.getId(),
        profile != null && profile.getBusinessName() != null
            ? profile.getBusinessName()
            : manufacturer.getFullName(),
        showContact ? (profile != null ? profile.getPhone() : null) : null,
        showContact ? (profile != null ? profile.getWhatsapp() : null) : null,
        profile != null ? profile.getRegion() : null,
        profile != null ? profile.getTown() : null,
        profile != null ? profile.getAddress() : null,
        profile != null && profile.getGhanaCardImageKey() != null,
        profile != null ? profile.getProductFocus() : null,
        buyingOffers,
        products);
  }

  private BigDecimal pricePerBag(Listing listing) {
    return listing.getPricePerKg().multiply(Units.KG_PER_BAG).setScale(2, RoundingMode.HALF_UP);
  }
}
