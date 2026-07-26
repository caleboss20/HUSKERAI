package com.huskerai.backend.valorization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.valorization.dto.FeedGuidance;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class FeedRecommendationServiceTest {

  private FeedInclusionRuleRepository feedInclusionRuleRepository;
  private FeedRecommendationService feedRecommendationService;

  @BeforeEach
  void setUp() {
    feedInclusionRuleRepository = mock(FeedInclusionRuleRepository.class);
    feedRecommendationService = new FeedRecommendationService(feedInclusionRuleRepository);
  }

  @Test
  void gradeAReturnsRecommendationsRespectingCrigMaxRates() {
    when(feedInclusionRuleRepository.findByGradeOrderByAnimalType(HuskGrade.A))
        .thenReturn(
            List.of(
                ruleOf(AnimalType.POULTRY, "10.00"),
                ruleOf(AnimalType.PIGS, "20.00"),
                ruleOf(AnimalType.SHEEP, "60.00")));

    FeedGuidance guidance = feedRecommendationService.guidanceFor(HuskGrade.A);

    assertThat(guidance.recommendations()).hasSize(3);
    assertThat(guidance.summary()).containsIgnoringCase("suitable for feed production");

    var byAnimal =
        guidance.recommendations().stream()
            .collect(java.util.stream.Collectors.toMap(r -> r.animalType(), r -> r.maxInclusionRatePercent()));
    assertThat(byAnimal.get(AnimalType.POULTRY)).isEqualByComparingTo("10.00");
    assertThat(byAnimal.get(AnimalType.PIGS)).isEqualByComparingTo("20.00");
    assertThat(byAnimal.get(AnimalType.SHEEP)).isEqualByComparingTo("60.00");
  }

  @Test
  void gradeCHasNoFeedRecommendationsAndExplainsCompostOnly() {
    when(feedInclusionRuleRepository.findByGradeOrderByAnimalType(HuskGrade.C)).thenReturn(List.of());

    FeedGuidance guidance = feedRecommendationService.guidanceFor(HuskGrade.C);

    assertThat(guidance.recommendations()).isEmpty();
    assertThat(guidance.summary()).containsIgnoringCase("compost");
    assertThat(guidance.summary()).containsIgnoringCase("not suitable for animal feed");
  }

  private FeedInclusionRule ruleOf(AnimalType animalType, String maxRate) {
    FeedInclusionRule rule = new FeedInclusionRule();
    rule.setAnimalType(animalType);
    rule.setGrade(HuskGrade.A);
    rule.setMaxInclusionRatePercent(new BigDecimal(maxRate));
    rule.setProcessingMethod(ProcessingMethod.FERMENTATION);
    rule.setNotes("test rule");
    return rule;
  }
}
