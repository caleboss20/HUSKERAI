package com.huskerai.backend.marketplace;

import com.huskerai.backend.auth.AuthenticatedUser;
import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.common.Units;
import com.huskerai.backend.common.exception.BadRequestException;
import com.huskerai.backend.common.exception.ConflictException;
import com.huskerai.backend.common.exception.ForbiddenException;
import com.huskerai.backend.common.exception.ResourceNotFoundException;
import com.huskerai.backend.marketplace.dto.CreateListingRequest;
import com.huskerai.backend.marketplace.dto.ListingResponse;
import com.huskerai.backend.marketplace.dto.UpdateListingRequest;
import com.huskerai.backend.scan.Scan;
import com.huskerai.backend.scan.ScanRepository;
import com.huskerai.backend.user.User;
import com.huskerai.backend.user.UserProfile;
import com.huskerai.backend.user.UserProfileRepository;
import com.huskerai.backend.user.UserRepository;
import com.huskerai.backend.user.UserRole;
import com.huskerai.backend.valorization.ValueEstimationService;
import com.huskerai.backend.valorization.dto.ValueEstimateResponse;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Creation branches on {@code direction}x{@code kind}, matching the frontend's {@code
 * rolePermissions.ts} matrix (enforced here server-side, not just trusted from the client):
 *
 * <pre>
 * SELLING + RAW_HUSK  (farmer only)       - sourced from an owned, weighed Scan; grade/quantity/
 *                                            value are derived from it, never client-supplied.
 * BUYING  + RAW_HUSK  (manufacturer only) - a standing offer: client supplies the grade they want
 *                                            to buy and their rate; open-ended, no fixed quantity.
 * SELLING + PROCESSED (manufacturer only) - a finished product: client supplies productType and
 *                                            quantityBags manually, since there's no scan behind it.
 * </pre>
 */
@Service
@RequiredArgsConstructor
public class ListingService {

  private final ListingRepository listingRepository;
  private final ScanRepository scanRepository;
  private final UserRepository userRepository;
  private final UserProfileRepository userProfileRepository;
  private final ValueEstimationService valueEstimationService;

  @Transactional
  public ListingResponse create(AuthenticatedUser principal, CreateListingRequest request) {
    validateRoleForCreate(principal.role(), request.direction(), request.kind());

    User owner = userRepository.getReferenceById(principal.id());
    Listing listing = new Listing();
    listing.setOwner(owner);
    listing.setDirection(request.direction());
    listing.setKind(request.kind());
    listing.setPricePerKg(
        request.pricePerBagGhs().divide(Units.KG_PER_BAG, 4, RoundingMode.HALF_UP));
    listing.setRegion(resolveRegion(principal.id()));
    listing.setStatus(ListingStatus.LISTED);

    if (request.kind() == ListingKind.RAW_HUSK) {
      if (request.direction() == ListingDirection.SELLING) {
        populateFromScan(listing, principal.id(), request.scanId());
      } else {
        if (request.grade() == null) {
          throw new BadRequestException("grade is required for a raw husk buying offer");
        }
        listing.setGrade(request.grade());
      }
    } else {
      if (request.direction() != ListingDirection.SELLING) {
        throw new BadRequestException("Processed-goods listings must be direction=SELLING");
      }
      if (request.productType() == null || request.productType().isBlank()) {
        throw new BadRequestException("productType is required for a processed-goods listing");
      }
      if (request.quantityBags() == null) {
        throw new BadRequestException("quantityBags is required for a processed-goods listing");
      }
      listing.setProductType(request.productType().trim());
      listing.setQuantityKg(BigDecimal.valueOf(request.quantityBags()).multiply(Units.KG_PER_BAG));
    }

    return ListingResponse.from(listingRepository.save(listing));
  }

  private void populateFromScan(Listing listing, UUID ownerId, UUID scanId) {
    if (scanId == null) {
      throw new BadRequestException("scanId is required for a raw husk listing");
    }
    Scan scan =
        scanRepository.findById(scanId).orElseThrow(() -> ResourceNotFoundException.of("Scan", scanId));
    if (!scan.getUser().getId().equals(ownerId)) {
      // 404, not 403 - don't reveal that a scan belonging to someone else exists.
      throw ResourceNotFoundException.of("Scan", scanId);
    }
    if (scan.getFreshWeightKg() == null) {
      throw new BadRequestException(
          "Weigh your batch (set freshWeightKg on the scan) before creating a listing");
    }

    ValueEstimateResponse valueEstimate =
        valueEstimationService.estimate(scan.getGrade(), scan.getFreshWeightKg());

    listing.setScan(scan);
    listing.setGrade(scan.getGrade());
    listing.setQuantityKg(valueEstimate.driedWeightKg());
    listing.setEstimatedValue(valueEstimate.estimatedValue());
  }

  private void validateRoleForCreate(UserRole role, ListingDirection direction, ListingKind kind) {
    if (role == null) {
      throw new ForbiddenException("Complete your account setup before creating a listing");
    }
    boolean allowed =
        switch (role) {
          case FARMER -> direction == ListingDirection.SELLING && kind == ListingKind.RAW_HUSK;
          case MANUFACTURER ->
              (direction == ListingDirection.SELLING && kind == ListingKind.PROCESSED)
                  || (direction == ListingDirection.BUYING && kind == ListingKind.RAW_HUSK);
          case END_BUYER, ADMIN -> false;
        };
    if (!allowed) {
      throw new ForbiddenException("Your account type cannot create this kind of listing");
    }
  }

  private String resolveRegion(UUID userId) {
    return userProfileRepository
        .findByUser_Id(userId)
        .map(UserProfile::getRegion)
        .orElse(null);
  }

  // readOnly transactions below: ListingResponse.from() lazily reads listing.getOwner() - with
  // open-in-view disabled (deliberately - see Phase 0), that proxy is only resolvable while the
  // Hibernate session is still open, i.e. for the duration of a transaction.
  @Transactional(readOnly = true)
  public ListingResponse get(UUID id) {
    return ListingResponse.from(requireListing(id));
  }

  @Transactional(readOnly = true)
  public Page<ListingResponse> search(
      String region,
      HuskGrade grade,
      ListingStatus status,
      ListingDirection direction,
      ListingKind kind,
      Pageable pageable) {
    return listingRepository
        .search(region, grade, status, direction, kind, pageable)
        .map(ListingResponse::from);
  }

  @Transactional(readOnly = true)
  public Page<ListingResponse> mine(UUID ownerId, Pageable pageable) {
    return listingRepository
        .findByOwner_IdOrderByCreatedAtDesc(ownerId, pageable)
        .map(ListingResponse::from);
  }

  @Transactional
  public ListingResponse updatePrice(
      AuthenticatedUser principal, UUID id, UpdateListingRequest request) {
    Listing listing = requireOwnedListing(principal.id(), id);
    if (listing.getStatus() != ListingStatus.LISTED) {
      throw new ConflictException("Only listings that are currently listed can be updated");
    }
    listing.setPricePerKg(
        request.pricePerBagGhs().divide(Units.KG_PER_BAG, 4, RoundingMode.HALF_UP));
    return ListingResponse.from(listingRepository.save(listing));
  }

  @Transactional
  public ListingResponse cancel(AuthenticatedUser principal, UUID id) {
    Listing listing = requireOwnedListing(principal.id(), id);
    if (listing.getStatus() != ListingStatus.LISTED && listing.getStatus() != ListingStatus.RESERVED) {
      throw new ConflictException("Listing cannot be cancelled from its current status");
    }
    listing.setStatus(ListingStatus.CANCELLED);
    return ListingResponse.from(listingRepository.save(listing));
  }

  private Listing requireListing(UUID id) {
    return listingRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Listing", id));
  }

  private Listing requireOwnedListing(UUID ownerId, UUID id) {
    Listing listing = requireListing(id);
    if (!listing.getOwner().getId().equals(ownerId)) {
      // 403, not 404: listings are public marketplace data, existence is already visible via
      // GET /listings/{id} to anyone - hiding it here would be pointless, unlike Scan ownership.
      throw new ForbiddenException("You do not own this listing");
    }
    return listing;
  }
}
