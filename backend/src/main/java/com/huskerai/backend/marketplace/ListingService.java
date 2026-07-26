package com.huskerai.backend.marketplace;

import com.huskerai.backend.auth.AuthenticatedUser;
import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.common.exception.BadRequestException;
import com.huskerai.backend.common.exception.ConflictException;
import com.huskerai.backend.common.exception.ForbiddenException;
import com.huskerai.backend.common.exception.ResourceNotFoundException;
import com.huskerai.backend.marketplace.dto.CreateListingRequest;
import com.huskerai.backend.marketplace.dto.ListingResponse;
import com.huskerai.backend.marketplace.dto.UpdateListingRequest;
import com.huskerai.backend.scan.Scan;
import com.huskerai.backend.scan.ScanRepository;
import com.huskerai.backend.valorization.ValueEstimationService;
import com.huskerai.backend.valorization.dto.ValueEstimateResponse;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ListingService {

  private final ListingRepository listingRepository;
  private final ScanRepository scanRepository;
  private final ValueEstimationService valueEstimationService;

  @Transactional
  public ListingResponse create(AuthenticatedUser principal, CreateListingRequest request) {
    Scan scan =
        scanRepository
            .findById(request.scanId())
            .orElseThrow(() -> ResourceNotFoundException.of("Scan", request.scanId()));
    if (!scan.getUser().getId().equals(principal.id())) {
      // 404, not 403 - don't reveal that a scan belonging to someone else exists.
      throw ResourceNotFoundException.of("Scan", request.scanId());
    }
    if (scan.getFreshWeightKg() == null) {
      throw new BadRequestException(
          "Weigh your batch (set freshWeightKg on the scan) before creating a listing");
    }

    ValueEstimateResponse valueEstimate =
        valueEstimationService.estimate(scan.getGrade(), scan.getFreshWeightKg());

    Listing listing = new Listing();
    listing.setFarmer(scan.getUser());
    listing.setScan(scan);
    listing.setGrade(scan.getGrade());
    listing.setQuantityKg(valueEstimate.driedWeightKg());
    listing.setPricePerKg(request.pricePerKgGhs());
    listing.setEstimatedValue(valueEstimate.estimatedValue());
    listing.setRegion(scan.getUser().getRegion());
    listing.setStatus(ListingStatus.LISTED);

    return ListingResponse.from(listingRepository.save(listing));
  }

  // readOnly transactions below: ListingResponse.from() lazily reads listing.getFarmer() - with
  // open-in-view disabled (deliberately - see Phase 0), that proxy is only resolvable while the
  // Hibernate session is still open, i.e. for the duration of a transaction.
  @Transactional(readOnly = true)
  public ListingResponse get(UUID id) {
    return ListingResponse.from(requireListing(id));
  }

  @Transactional(readOnly = true)
  public Page<ListingResponse> search(
      String region, HuskGrade grade, ListingStatus status, Pageable pageable) {
    return listingRepository.search(region, grade, status, pageable).map(ListingResponse::from);
  }

  @Transactional(readOnly = true)
  public Page<ListingResponse> mine(UUID farmerId, Pageable pageable) {
    return listingRepository
        .findByFarmer_IdOrderByCreatedAtDesc(farmerId, pageable)
        .map(ListingResponse::from);
  }

  @Transactional
  public ListingResponse updatePrice(
      AuthenticatedUser principal, UUID id, UpdateListingRequest request) {
    Listing listing = requireOwnedListing(principal.id(), id);
    if (listing.getStatus() != ListingStatus.LISTED) {
      throw new ConflictException("Only listings that are currently listed can be updated");
    }
    listing.setPricePerKg(request.pricePerKgGhs());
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

  private Listing requireOwnedListing(UUID farmerId, UUID id) {
    Listing listing = requireListing(id);
    if (!listing.getFarmer().getId().equals(farmerId)) {
      // 403, not 404: listings are public marketplace data, existence is already visible via
      // GET /listings/{id} to anyone - hiding it here would be pointless, unlike Scan ownership.
      throw new ForbiddenException("You do not own this listing");
    }
    return listing;
  }
}
