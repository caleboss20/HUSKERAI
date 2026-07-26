package com.huskerai.backend.valorization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.valorization.dto.ValueEstimateResponse;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ValueEstimationServiceTest {

  private MarketPriceRepository marketPriceRepository;
  private ValueEstimationService valueEstimationService;

  @BeforeEach
  void setUp() {
    marketPriceRepository = mock(MarketPriceRepository.class);
    valueEstimationService = new ValueEstimationService(marketPriceRepository);
  }

  @Test
  void appliesDryingLossAndGradeAMultiplierAt100Percent() {
    when(marketPriceRepository.findAll())
        .thenReturn(List.of(priceOf("MAIZE", "4.00"), priceOf("SOYA_BEAN_MEAL", "6.00")));

    ValueEstimateResponse estimate = valueEstimationService.estimate(HuskGrade.A, new BigDecimal("100"));

    // referencePrice = avg(4.00, 6.00) = 5.00 ; driedWeight = 100 * 0.20 = 20.00
    // value = 20.00 * 5.00 * 1.00 = 100.00
    assertThat(estimate.freshWeightKg()).isEqualByComparingTo("100");
    assertThat(estimate.driedWeightKg()).isEqualByComparingTo("20.00");
    assertThat(estimate.referencePricePerKg()).isEqualByComparingTo("5.00");
    assertThat(estimate.gradeMultiplier()).isEqualByComparingTo("1.00");
    assertThat(estimate.estimatedValue()).isEqualByComparingTo("100.00");
    assertThat(estimate.currency()).isEqualTo("GHS");
  }

  @Test
  void appliesGradeBMultiplierAt65Percent() {
    when(marketPriceRepository.findAll())
        .thenReturn(List.of(priceOf("MAIZE", "4.00"), priceOf("SOYA_BEAN_MEAL", "6.00")));

    ValueEstimateResponse estimate = valueEstimationService.estimate(HuskGrade.B, new BigDecimal("100"));

    // 20.00 (dried) * 5.00 (avg price) * 0.65 = 65.00
    assertThat(estimate.estimatedValue()).isEqualByComparingTo("65.00");
  }

  @Test
  void appliesGradeCMultiplierAt25Percent() {
    when(marketPriceRepository.findAll())
        .thenReturn(List.of(priceOf("MAIZE", "4.00"), priceOf("SOYA_BEAN_MEAL", "6.00")));

    ValueEstimateResponse estimate = valueEstimationService.estimate(HuskGrade.C, new BigDecimal("100"));

    // 20.00 (dried) * 5.00 (avg price) * 0.25 = 25.00
    assertThat(estimate.estimatedValue()).isEqualByComparingTo("25.00");
  }

  @Test
  void throwsWhenNoReferencePricesConfigured() {
    when(marketPriceRepository.findAll()).thenReturn(List.of());

    assertThatThrownBy(() -> valueEstimationService.estimate(HuskGrade.A, BigDecimal.TEN))
        .isInstanceOf(IllegalStateException.class);
  }

  private MarketPrice priceOf(String ingredient, String pricePerKg) {
    MarketPrice price = new MarketPrice();
    price.setIngredient(FeedIngredient.valueOf(ingredient));
    price.setPricePerKg(new BigDecimal(pricePerKg));
    price.setEffectiveDate(LocalDate.now());
    return price;
  }
}
