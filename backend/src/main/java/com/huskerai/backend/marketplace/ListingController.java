package com.huskerai.backend.marketplace;

import com.huskerai.backend.auth.AuthenticatedUser;
import com.huskerai.backend.common.ApiResponse;
import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.marketplace.dto.CreateListingRequest;
import com.huskerai.backend.marketplace.dto.ListingResponse;
import com.huskerai.backend.marketplace.dto.UpdateListingRequest;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/listings")
@RequiredArgsConstructor
public class ListingController {

  private final ListingService listingService;

  /** Which roles may create which direction/kind combination is enforced in {@link ListingService}. */
  @PostMapping
  public ApiResponse<ListingResponse> create(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @Valid @RequestBody CreateListingRequest request) {
    return ApiResponse.ok(listingService.create(principal, request));
  }

  @GetMapping
  public ApiResponse<Page<ListingResponse>> search(
      @RequestParam(required = false) String region,
      @RequestParam(required = false) HuskGrade grade,
      @RequestParam(required = false) ListingStatus status,
      @RequestParam(required = false) ListingDirection direction,
      @RequestParam(required = false) ListingKind kind,
      @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
    return ApiResponse.ok(listingService.search(region, grade, status, direction, kind, pageable));
  }

  @GetMapping("/mine")
  public ApiResponse<Page<ListingResponse>> mine(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
    return ApiResponse.ok(listingService.mine(principal.id(), pageable));
  }

  @GetMapping("/{id}")
  public ApiResponse<ListingResponse> get(@PathVariable UUID id) {
    return ApiResponse.ok(listingService.get(id));
  }

  @PatchMapping("/{id}")
  public ApiResponse<ListingResponse> update(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @PathVariable UUID id,
      @Valid @RequestBody UpdateListingRequest request) {
    return ApiResponse.ok(listingService.update(principal, id, request));
  }

  @PostMapping("/{id}/cancel")
  public ApiResponse<ListingResponse> cancel(
      @AuthenticationPrincipal AuthenticatedUser principal, @PathVariable UUID id) {
    return ApiResponse.ok(listingService.cancel(principal, id));
  }

  /** Re-verifies a raw-husk listing with a fresh scan once its grade verification has gone stale
   * ({@link ListingResponse#gradeStale()}) - same image-accepting shape as {@code POST /scans}. */
  @PatchMapping(value = "/{id}/rescan", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public ApiResponse<ListingResponse> rescan(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @PathVariable UUID id,
      @RequestParam("images") List<MultipartFile> images,
      @RequestParam(value = "freshWeightKg", required = false) BigDecimal freshWeightKg) {
    return ApiResponse.ok(listingService.rescan(principal, id, images, freshWeightKg));
  }
}
