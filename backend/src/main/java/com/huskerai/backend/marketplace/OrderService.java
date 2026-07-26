package com.huskerai.backend.marketplace;

import com.huskerai.backend.auth.AuthenticatedUser;
import com.huskerai.backend.common.exception.BadRequestException;
import com.huskerai.backend.common.exception.ConflictException;
import com.huskerai.backend.common.exception.ForbiddenException;
import com.huskerai.backend.common.exception.ResourceNotFoundException;
import com.huskerai.backend.marketplace.dto.CreateOrderRequest;
import com.huskerai.backend.marketplace.dto.OrderResponse;
import com.huskerai.backend.user.UserRepository;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Whole-listing orders only (no partial fulfillment) - creating an order immediately reserves the
 * listing so a second buyer can't also order it; rejecting/cancelling releases it back to LISTED.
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

  @Transactional
  public OrderResponse create(AuthenticatedUser principal, UUID listingId, CreateOrderRequest request) {
    Listing listing =
        listingRepository.findById(listingId).orElseThrow(() -> ResourceNotFoundException.of("Listing", listingId));
    if (listing.getStatus() != ListingStatus.LISTED) {
      throw new ConflictException("This listing is not currently available");
    }
    if (listing.getFarmer().getId().equals(principal.id())) {
      throw new BadRequestException("You cannot order your own listing");
    }

    Order order = new Order();
    order.setListing(listing);
    order.setBuyer(userRepository.getReferenceById(principal.id()));
    order.setSeller(listing.getFarmer());
    order.setQuantityKg(listing.getQuantityKg());
    order.setAgreedPricePerKg(listing.getPricePerKg());
    order.setStatus(OrderStatus.PENDING);
    order.setMessage(request.message());
    order = orderRepository.save(order);

    listing.setStatus(ListingStatus.RESERVED);
    listingRepository.save(listing);

    return OrderResponse.from(order, principal.id());
  }

  // readOnly: same reasoning as ListingService - OrderResponse.from() lazily reads
  // order.getBuyer()/getSeller()/getListing(), which need an open Hibernate session.
  @Transactional(readOnly = true)
  public OrderResponse get(AuthenticatedUser principal, UUID orderId) {
    Order order = requireOrder(orderId);
    requireParty(principal, order);
    return OrderResponse.from(order, principal.id());
  }

  @Transactional(readOnly = true)
  public Page<OrderResponse> mine(UUID userId, Pageable pageable) {
    return orderRepository
        .findByBuyer_IdOrSeller_IdOrderByCreatedAtDesc(userId, userId, pageable)
        .map(order -> OrderResponse.from(order, userId));
  }

  @Transactional
  public OrderResponse accept(AuthenticatedUser principal, UUID orderId) {
    Order order = requireOrder(orderId);
    requireSeller(principal, order);
    requireStatus(order, OrderStatus.PENDING);
    order.setStatus(OrderStatus.ACCEPTED);
    return OrderResponse.from(orderRepository.save(order), principal.id());
  }

  @Transactional
  public OrderResponse reject(AuthenticatedUser principal, UUID orderId) {
    Order order = requireOrder(orderId);
    requireSeller(principal, order);
    requireStatus(order, OrderStatus.PENDING);
    order.setStatus(OrderStatus.REJECTED);
    releaseListing(order.getListing());
    return OrderResponse.from(orderRepository.save(order), principal.id());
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
    return OrderResponse.from(orderRepository.save(order), principal.id());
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

    return OrderResponse.from(orderRepository.save(order), principal.id());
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
