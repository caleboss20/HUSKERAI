package com.huskerai.backend.scan.dto;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.common.HuskUseCase;
import com.huskerai.backend.common.Units;
import com.huskerai.backend.scan.Scan;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ScanSummaryResponse(
    UUID id,
    String imageUrl,
    HuskGrade grade,
    List<HuskUseCase> useCases,
    Double confidence,
    Double moistureEstimatePercent,
    Integer huskCount,
    BigDecimal freshWeightKg,
    Integer estimatedBags,
    Instant createdAt) {

  public static ScanSummaryResponse from(Scan scan, String imageUrl, BigDecimal driedWeightKg) {
    Integer estimatedBags =
        driedWeightKg == null
            ? null
            : driedWeightKg.divide(Units.KG_PER_BAG, 0, RoundingMode.HALF_UP).intValue();
    return new ScanSummaryResponse(
        scan.getId(),
        imageUrl,
        scan.getGrade(),
        HuskUseCase.forGrade(scan.getGrade()),
        scan.getConfidence(),
        scan.getMoistureEstimatePercent(),
        scan.getHuskCount(),
        scan.getFreshWeightKg(),
        estimatedBags,
        scan.getCreatedAt());
  }
}
