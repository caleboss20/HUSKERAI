package com.huskerai.backend.valorization;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.valorization.dto.FeedGuidance;
import com.huskerai.backend.valorization.dto.FeedRecommendationResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * Transparent, rules-based feed recommendation engine (deliberately not ML - the proposal calls
 * for an auditable, domain-expert-updatable mapping from grade to CRIG-validated inclusion rates,
 * not a black box).
 */
@Service
@RequiredArgsConstructor
public class FeedRecommendationService {

  private final FeedInclusionRuleRepository feedInclusionRuleRepository;

  public FeedGuidance guidanceFor(HuskGrade grade) {
    var recommendations =
        feedInclusionRuleRepository.findByGradeOrderByAnimalType(grade).stream()
            .map(FeedRecommendationResponse::from)
            .toList();

    return new FeedGuidance(summaryFor(grade), recommendations);
  }

  private String summaryFor(HuskGrade grade) {
    return switch (grade) {
      case A ->
          "Fresh, high-quality husks - suitable for feed production across all approved animal"
              + " types after appropriate processing.";
      case B ->
          "Moderately dried husks with acceptable nutritional quality - suitable for feed with"
              + " standard processing.";
      case C -> "Degraded husks - not suitable for animal feed. Recommended for composting only.";
    };
  }
}
