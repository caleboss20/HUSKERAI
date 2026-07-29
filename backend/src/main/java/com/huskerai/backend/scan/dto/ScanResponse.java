package com.huskerai.backend.scan.dto;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.common.HuskUseCase;
import com.huskerai.backend.scan.Scan;
import com.huskerai.backend.valorization.dto.FeedGuidance;
import com.huskerai.backend.valorization.dto.ValueEstimateResponse;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ScanResponse(
    UUID id,
    String imageUrl,
    /** Dominant grade of {@code gradeBreakdown} (most individually-classified husks, ties broken
     * toward the lower grade) - a single-husk scan's breakdown is just one 100% entry. */
    HuskGrade grade,
    List<HuskUseCase> useCases,
    Double confidence,
    Integer huskCount,
    Double moistureEstimatePercent,
    String modelVersion,
    BigDecimal freshWeightKg,
    Instant createdAt,
    List<GradeBreakdownEntry> gradeBreakdown,
    FeedGuidance feedGuidance,
    ValueEstimateResponse valueEstimate) {

  public static ScanResponse from(
      Scan scan,
      String imageUrl,
      List<GradeBreakdownEntry> gradeBreakdown,
      FeedGuidance feedGuidance,
      ValueEstimateResponse valueEstimate) {
    return new ScanResponse(
        scan.getId(),
        imageUrl,
        scan.getGrade(),
        HuskUseCase.forGrade(scan.getGrade()),
        scan.getConfidence(),
        scan.getHuskCount(),
        scan.getMoistureEstimatePercent(),
        scan.getModelVersion(),
        scan.getFreshWeightKg(),
        scan.getCreatedAt(),
        gradeBreakdown,
        feedGuidance,
        valueEstimate);
  }
}
