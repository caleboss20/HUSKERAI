package com.huskerai.backend.valorization;

import com.huskerai.backend.common.ApiResponse;
import com.huskerai.backend.valorization.dto.AdminFeedRuleResponse;
import com.huskerai.backend.valorization.dto.MarketPriceResponse;
import com.huskerai.backend.valorization.dto.UpdateFeedRuleRequest;
import com.huskerai.backend.valorization.dto.UpdateMarketPriceRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

  private final AdminValorizationService adminValorizationService;

  @GetMapping("/feed-rules")
  public ApiResponse<List<AdminFeedRuleResponse>> listFeedRules() {
    return ApiResponse.ok(adminValorizationService.listFeedRules());
  }

  @PatchMapping("/feed-rules/{id}")
  public ApiResponse<AdminFeedRuleResponse> updateFeedRule(
      @PathVariable UUID id, @Valid @RequestBody UpdateFeedRuleRequest request) {
    return ApiResponse.ok(adminValorizationService.updateFeedRule(id, request));
  }

  @GetMapping("/market-prices")
  public ApiResponse<List<MarketPriceResponse>> listMarketPrices() {
    return ApiResponse.ok(adminValorizationService.listMarketPrices());
  }

  @PatchMapping("/market-prices/{id}")
  public ApiResponse<MarketPriceResponse> updateMarketPrice(
      @PathVariable UUID id, @Valid @RequestBody UpdateMarketPriceRequest request) {
    return ApiResponse.ok(adminValorizationService.updateMarketPrice(id, request));
  }
}
