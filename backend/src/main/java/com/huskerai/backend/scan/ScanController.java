package com.huskerai.backend.scan;

import com.huskerai.backend.auth.AuthenticatedUser;
import com.huskerai.backend.common.ApiResponse;
import com.huskerai.backend.scan.dto.OverlapCheckResponse;
import com.huskerai.backend.scan.dto.ScanResponse;
import com.huskerai.backend.scan.dto.ScanSummaryResponse;
import com.huskerai.backend.scan.dto.UpdateScanWeightRequest;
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
@RequestMapping("/api/v1/scans")
@RequiredArgsConstructor
public class ScanController {

  private final ScanService scanService;

  /** {@code images} is 1-to-N photos - several shots of one husk pile that didn't fit in one
   * frame get pooled into one grade breakdown, same as a single ordinary photo (N=1). */
  @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public ApiResponse<ScanResponse> create(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @RequestParam("images") List<MultipartFile> images,
      @RequestParam(value = "freshWeightKg", required = false) BigDecimal freshWeightKg) {
    return ApiResponse.ok(scanService.createScan(principal.id(), images, freshWeightKg));
  }

  /** Used while taking multiple shots of one pile, to warn a farmer off re-photographing a
   * section they've already covered (which would double-count husks in the final tally). */
  @PostMapping(value = "/check-overlap", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public ApiResponse<OverlapCheckResponse> checkOverlap(
      @RequestParam("image1") MultipartFile image1, @RequestParam("image2") MultipartFile image2) {
    return ApiResponse.ok(scanService.checkOverlap(image1, image2));
  }

  @GetMapping("/{id}")
  public ApiResponse<ScanResponse> get(
      @AuthenticationPrincipal AuthenticatedUser principal, @PathVariable UUID id) {
    return ApiResponse.ok(scanService.getScan(principal.id(), id));
  }

  @GetMapping
  public ApiResponse<Page<ScanSummaryResponse>> list(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
          Pageable pageable) {
    return ApiResponse.ok(scanService.listForUser(principal.id(), pageable));
  }

  @PatchMapping("/{id}")
  public ApiResponse<ScanResponse> updateWeight(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @PathVariable UUID id,
      @Valid @RequestBody UpdateScanWeightRequest request) {
    return ApiResponse.ok(scanService.updateWeight(principal.id(), id, request.freshWeightKg()));
  }
}
