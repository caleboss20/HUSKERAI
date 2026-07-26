package com.huskerai.backend.valorization.dto;

import com.huskerai.backend.valorization.AnimalType;
import com.huskerai.backend.valorization.FeedInclusionRule;
import com.huskerai.backend.valorization.ProcessingMethod;
import java.math.BigDecimal;

public record FeedRecommendationResponse(
    AnimalType animalType,
    BigDecimal maxInclusionRatePercent,
    ProcessingMethod processingMethod,
    String notes) {

  public static FeedRecommendationResponse from(FeedInclusionRule rule) {
    return new FeedRecommendationResponse(
        rule.getAnimalType(),
        rule.getMaxInclusionRatePercent(),
        rule.getProcessingMethod(),
        rule.getNotes());
  }
}
