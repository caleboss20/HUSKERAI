package com.huskerai.backend.marketplace;

import com.huskerai.backend.common.ApiResponse;
import com.huskerai.backend.marketplace.dto.ManufacturerSummaryResponse;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/manufacturers")
@RequiredArgsConstructor
public class ManufacturerDirectoryController {

  private final ManufacturerDirectoryService manufacturerDirectoryService;

  @GetMapping
  public ApiResponse<Page<ManufacturerSummaryResponse>> list(
      @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
    return ApiResponse.ok(manufacturerDirectoryService.list(pageable));
  }

  @GetMapping("/{id}")
  public ApiResponse<ManufacturerSummaryResponse> get(@PathVariable UUID id) {
    return ApiResponse.ok(manufacturerDirectoryService.get(id));
  }
}
