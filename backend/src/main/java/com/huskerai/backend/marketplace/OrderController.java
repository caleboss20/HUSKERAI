package com.huskerai.backend.marketplace;

import com.huskerai.backend.auth.AuthenticatedUser;
import com.huskerai.backend.common.ApiResponse;
import com.huskerai.backend.marketplace.dto.CreateOrderRequest;
import com.huskerai.backend.marketplace.dto.OrderResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class OrderController {

  private final OrderService orderService;

  @PostMapping("/api/v1/listings/{listingId}/orders")
  @PreAuthorize("hasAnyRole('AGGREGATOR','MANUFACTURER')")
  public ApiResponse<OrderResponse> create(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @PathVariable UUID listingId,
      @Valid @RequestBody CreateOrderRequest request) {
    return ApiResponse.ok(orderService.create(principal, listingId, request));
  }

  @GetMapping("/api/v1/orders")
  public ApiResponse<Page<OrderResponse>> mine(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
    return ApiResponse.ok(orderService.mine(principal.id(), pageable));
  }

  @GetMapping("/api/v1/orders/{id}")
  public ApiResponse<OrderResponse> get(
      @AuthenticationPrincipal AuthenticatedUser principal, @PathVariable UUID id) {
    return ApiResponse.ok(orderService.get(principal, id));
  }

  @PostMapping("/api/v1/orders/{id}/accept")
  public ApiResponse<OrderResponse> accept(
      @AuthenticationPrincipal AuthenticatedUser principal, @PathVariable UUID id) {
    return ApiResponse.ok(orderService.accept(principal, id));
  }

  @PostMapping("/api/v1/orders/{id}/reject")
  public ApiResponse<OrderResponse> reject(
      @AuthenticationPrincipal AuthenticatedUser principal, @PathVariable UUID id) {
    return ApiResponse.ok(orderService.reject(principal, id));
  }

  @PostMapping("/api/v1/orders/{id}/cancel")
  public ApiResponse<OrderResponse> cancel(
      @AuthenticationPrincipal AuthenticatedUser principal, @PathVariable UUID id) {
    return ApiResponse.ok(orderService.cancel(principal, id));
  }

  @PostMapping("/api/v1/orders/{id}/complete")
  public ApiResponse<OrderResponse> complete(
      @AuthenticationPrincipal AuthenticatedUser principal, @PathVariable UUID id) {
    return ApiResponse.ok(orderService.complete(principal, id));
  }
}
