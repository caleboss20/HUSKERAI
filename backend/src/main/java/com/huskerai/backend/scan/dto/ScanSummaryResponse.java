package com.huskerai.backend.scan.dto;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.scan.Scan;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record ScanSummaryResponse(
    UUID id,
    String imageUrl,
    HuskGrade grade,
    Double confidence,
    Integer huskCount,
    BigDecimal freshWeightKg,
    Instant createdAt) {

  public static ScanSummaryResponse from(Scan scan, String imageUrl) {
    return new ScanSummaryResponse(
        scan.getId(),
        imageUrl,
        scan.getGrade(),
        scan.getConfidence(),
        scan.getHuskCount(),
        scan.getFreshWeightKg(),
        scan.getCreatedAt());
  }
}
