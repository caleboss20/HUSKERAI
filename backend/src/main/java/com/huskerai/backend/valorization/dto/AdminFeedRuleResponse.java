package com.huskerai.backend.valorization.dto;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.valorization.AnimalType;
import com.huskerai.backend.valorization.FeedInclusionRule;
import com.huskerai.backend.valorization.ProcessingMethod;
import java.math.BigDecimal;
import java.util.UUID;

public record AdminFeedRuleResponse(
    UUID id,
    AnimalType animalType,
    HuskGrade grade,
    BigDecimal maxInclusionRatePercent,
    ProcessingMethod processingMethod,
    String notes,
    String sourceCitation) {

  public static AdminFeedRuleResponse from(FeedInclusionRule rule) {
    return new AdminFeedRuleResponse(
        rule.getId(),
        rule.getAnimalType(),
        rule.getGrade(),
        rule.getMaxInclusionRatePercent(),
        rule.getProcessingMethod(),
        rule.getNotes(),
        rule.getSourceCitation());
  }
}
