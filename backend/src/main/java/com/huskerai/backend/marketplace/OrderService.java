package com.huskerai.backend.marketplace;

import com.huskerai.backend.auth.AuthenticatedUser;
import com.huskerai.backend.common.Units;
import com.huskerai.backend.common.exception.BadRequestException;
import com.huskerai.backend.common.exception.ConflictException;
import com.huskerai.backend.common.exception.ForbiddenException;
import com.huskerai.backend.common.exception.ResourceNotFoundException;
import com.huskerai.backend.marketplace.dto.CreateOrderRequest;
import com.huskerai.backend.marketplace.dto.OrderResponse;
import com.huskerai.backend.user.User;
import com.huskerai.backend.user.UserProfile;
import com.huskerai.backend.user.UserProfileRepository;
import com.huskerai.backend.user.UserRepository;
import com.huskerai.backend.user.UserRole;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * An order always references a {@link Listing}, whichever direction it is: for a {@code SELLING}
 * listing the owner is the seller and the order's creator is the buyer (the original "buy" flow);
 * for a {@code BUYING} listing (a manufacturer's standing offer) it's reversed - the owner is the
 * buyer and the order's creator (a farmer) is the seller. {@code buyer}/{@code seller} always mean
 * "who pays" / "who provides the goods", never "who owns the listing".
 *
 * <p>Whole-listing orders only (no partial-fulfillment inventory tracking) - creating an order
 * immediately reserves the listing so a second party can't also order it; rejecting/cancelling
 * releases it back to LISTED.
 *
 * <pre>
 * PENDING  --accept--&gt; ACCEPTED --complete--&gt; COMPLETED   (listing: LISTED -&gt; RESERVED -&gt; SOLD)
 *          --reject--&gt; REJECTED                            (listing back to LISTED)
 *          --cancel--&gt; CANCELLED  (buyer only while PENDING; either party while ACCEPTED)
 * </pre>
 */
@Service
@RequiredArgsConstructor
public class OrderService {

  private final OrderRepository orderRepository;
  private final ListingRepository listingRepository;
  private final UserRepository userRepository;
  private final UserProfileRepository userProfileRepository;
  private final ListingProperties listingProperties;

  @Transactional
  public OrderResponse create(AuthenticatedUser principal, UUID listingId, CreateOrderRequest request) {
    Listing listing =
        listingRepository.findById(listingId).orElseThrow(() -> ResourceNotFoundException.of("Listing", listingId));
    if (listing.getStatus() != ListingStatus.LISTED) {
      throw new ConflictException("This listing is not currently available");
    }
    if (listing.getOwner().getId().equals(principal.id())) {
      throw new BadRequestException("You cannot order your own listing");
    }
    validateRoleForOrder(principal.role(), listing);
    requireFreshGradeVerification(listing);

    BigDecimal requestedKg = BigDecimal.valueOf(request.quantityBags()).multiply(Units.KG_PER_BAG);
    if (listing.getQuantityKg() != null && requestedKg.compareTo(listing.getQuantityKg()) > 0) {
      throw new BadRequestException("Requested quantity exceeds what's available in this listing");
    }

    User principalRef = userRepository.getReferenceById(principal.id());
    Order order = new Order();
    order.setListing(listing);
    if (listing.getDirection() == ListingDirection.SELLING) {
      order.setSeller(listing.getOwner());
      order.setBuyer(principalRef);
    } else {
      order.setBuyer(listing.getOwner());
      order.setSeller(principalRef);
    }
    order.setQuantityKg(requestedKg);
    order.setAgreedPricePerKg(listing.getPricePerKg());
    order.setStatus(OrderStatus.PENDING);
    order.setMessage(request.message());
    order = orderRepository.save(order);

    listing.setStatus(ListingStatus.RESERVED);
    listingRepository.save(listing);

    return toResponse(order, principal.id());
  }

  /**
   * Who may act against a given listing, matching the frontend's {@code rolePermissions.ts}: a
   * manufacturer buys raw husk, a farmer sells raw husk (into a manufacturer's standing offer), an
   * end_buyer buys processed goods. {@code BUYING} listings are always {@code RAW_HUSK} (enforced
   * in {@link ListingService#create}), so the farmer check doesn't need to branch on kind.
   */
  private void validateRoleForOrder(UserRole role, Listing listing) {
    boolean allowed =
        role != null
            && switch (listing.getDirection()) {
              case SELLING ->
                  switch (listing.getKind()) {
                    case RAW_HUSK -> role == UserRole.MANUFACTURER;
                    case PROCESSED -> role == UserRole.END_BUYER;
                  };
              case BUYING -> role == UserRole.FARMER;
            };
    if (!allowed) {
      throw new ForbiddenException("Your account type cannot place an order on this listing");
    }
  }

  /**
   * Blocks a NEW order from being placed against a raw-husk listing whose grade verification has
   * gone stale (see {@link ListingProperties}) - a husk's real grade can drift over days, and this
   * is the one point where a buyer is about to commit real money to it. Deliberately doesn't touch
   * orders already in flight - only gates new commitments, not existing ones.
   */
  private void requireFreshGradeVerification(Listing listing) {
    if (listing.getKind() != ListingKind.RAW_HUSK
        || listing.getDirection() != ListingDirection.SELLING
        || listing.getScan() == null) {
      return;
    }
    Instant verifiedAt = listing.getScan().getCreatedAt();
    Instant staleCutoff = Instant.now().minus(listingProperties.gradeStaleAfterDays(), ChronoUnit.DAYS);
    if (verifiedAt.isBefore(staleCutoff)) {
      long daysAgo = ChronoUnit.DAYS.between(verifiedAt, Instant.now());
      throw new BadRequestException(
          "This listing's grade was verified %d days ago and needs a fresh scan before it can be ordered."
              .formatted(daysAgo));
    }
  }

  // readOnly: same reasoning as ListingService - OrderResponse.from() lazily reads
  // order.getBuyer()/getSeller()/getListing(), which need an open Hibernate session.
  @Transactional(readOnly = true)
  public OrderResponse get(AuthenticatedUser principal, UUID orderId) {
    Order order = requireOrder(orderId);
    requireParty(principal, order);
    return toResponse(order, principal.id());
  }

  @Transactional(readOnly = true)
  public Page<OrderResponse> mine(UUID userId, Pageable pageable) {
    Page<Order> page =
        orderRepository.findByBuyer_IdOrSeller_IdOrderByCreatedAtDesc(userId, userId, pageable);
    Map<UUID, UserProfile> profilesByUserId =
        userProfileRepository
            .findByUser_IdIn(
                page.getContent().stream()
                    .flatMap(o -> Stream.of(o.getBuyer().getId(), o.getSeller().getId()))
                    .distinct()
                    .toList())
            .stream()
            .collect(Collectors.toMap(p -> p.getUser().getId(), Function.identity()));
    return page.map(
        order ->
            OrderResponse.from(
                order,
                userId,
                profilesByUserId.get(order.getBuyer().getId()),
                profilesByUserId.get(order.getSeller().getId())));
  }

  @Transactional
  public OrderResponse accept(AuthenticatedUser principal, UUID orderId) {
    Order order = requireOrder(orderId);
    requireSeller(principal, order);
    requireStatus(order, OrderStatus.PENDING);
    order.setStatus(OrderStatus.ACCEPTED);
    return toResponse(orderRepository.save(order), principal.id());
  }

  @Transactional
  public OrderResponse reject(AuthenticatedUser principal, UUID orderId) {
    Order order = requireOrder(orderId);
    requireSeller(principal, order);
    requireStatus(order, OrderStatus.PENDING);
    order.setStatus(OrderStatus.REJECTED);
    releaseListing(order.getListing());
    return toResponse(orderRepository.save(order), principal.id());
  }

  @Transactional
  public OrderResponse cancel(AuthenticatedUser principal, UUID orderId) {
    Order order = requireOrder(orderId);
    requireParty(principal, order);

    boolean isBuyer = order.getBuyer().getId().equals(principal.id());
    if (order.getStatus() == OrderStatus.PENDING && !isBuyer) {
      throw new ForbiddenException("Only the buyer can cancel a pending order - the seller should reject it instead");
    }
    if (order.getStatus() != OrderStatus.PENDING && order.getStatus() != OrderStatus.ACCEPTED) {
      throw new ConflictException("Order cannot be cancelled from its current status");
    }

    order.setStatus(OrderStatus.CANCELLED);
    releaseListing(order.getListing());
    return toResponse(orderRepository.save(order), principal.id());
  }

  @Transactional
  public OrderResponse complete(AuthenticatedUser principal, UUID orderId) {
    Order order = requireOrder(orderId);
    requireSeller(principal, order);
    requireStatus(order, OrderStatus.ACCEPTED);

    order.setStatus(OrderStatus.COMPLETED);
    Listing listing = order.getListing();
    listing.setStatus(ListingStatus.SOLD);
    listingRepository.save(listing);

    return toResponse(orderRepository.save(order), principal.id());
  }

  private OrderResponse toResponse(Order order, UUID viewerId) {
    UserProfile buyerProfile = userProfileRepository.findByUser_Id(order.getBuyer().getId()).orElse(null);
    UserProfile sellerProfile = userProfileRepository.findByUser_Id(order.getSeller().getId()).orElse(null);
    return OrderResponse.from(order, viewerId, buyerProfile, sellerProfile);
  }

  private void releaseListing(Listing listing) {
    if (listing.getStatus() == ListingStatus.RESERVED) {
      listing.setStatus(ListingStatus.LISTED);
      listingRepository.save(listing);
    }
  }

  private void requireSeller(AuthenticatedUser principal, Order order) {
    if (!order.getSeller().getId().equals(principal.id())) {
      throw new ForbiddenException("Only the seller can perform this action");
    }
  }

  private void requireParty(AuthenticatedUser principal, Order order) {
    boolean isBuyer = order.getBuyer().getId().equals(principal.id());
    boolean isSeller = order.getSeller().getId().equals(principal.id());
    if (!isBuyer && !isSeller) {
      // 404, not 403 - orders are private between the two parties, existence shouldn't leak.
      throw ResourceNotFoundException.of("Order", order.getId());
    }
  }

  private void requireStatus(Order order, OrderStatus expected) {
    if (order.getStatus() != expected) {
      throw new ConflictException("Order is not in the expected state (%s)".formatted(expected));
    }
  }

  private Order requireOrder(UUID id) {
    return orderRepository.findById(id).orElseThrow(() -> ResourceNotFoundException.of("Order", id));
  }
}
