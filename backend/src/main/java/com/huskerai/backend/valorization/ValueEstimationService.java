package com.huskerai.backend.valorization;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.common.Units;
import com.huskerai.backend.valorization.dto.ValueEstimateResponse;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * Estimates what a farmer's CPH batch is worth by benchmarking against the conventional feed
 * ingredients it replaces (soya bean meal, maize), per the proposal's own methodology:
 *
 * <pre>
 * driedWeightKg = freshWeightKg x (1 - drying loss)   // ~80% weight lost drying fresh -> dried
 * estimatedValue = driedWeightKg x referencePricePerKg x gradeMultiplier
 * </pre>
 *
 * The reference price is the average of all seeded {@link MarketPrice} rows - the proposal names
 * both soya bean meal and maize as benchmarks without specifying how to combine them, so an
 * average of the two is the interpretation used here.
 */
@Service
@RequiredArgsConstructor
public class ValueEstimationService {

  private static final String CURRENCY = "GHS";
  private static final BigDecimal DRYING_YIELD_RATE = BigDecimal.valueOf(0.20); // fresh -> dried retains ~20%

  private static final Map<HuskGrade, BigDecimal> GRADE_VALUE_MULTIPLIER =
      Map.of(
          HuskGrade.A, BigDecimal.valueOf(1.00),
          HuskGrade.B, BigDecimal.valueOf(0.65),
          HuskGrade.C, BigDecimal.valueOf(0.25));

  private final MarketPriceRepository marketPriceRepository;

  public ValueEstimateResponse estimate(HuskGrade grade, BigDecimal freshWeightKg) {
    BigDecimal driedWeightKg = driedWeightKg(freshWeightKg);
    BigDecimal referencePricePerKg = averageReferencePrice();
    BigDecimal gradeMultiplier = GRADE_VALUE_MULTIPLIER.get(grade);
    BigDecimal pricePerKg = referencePricePerKg.multiply(gradeMultiplier).setScale(4, RoundingMode.HALF_UP);
    BigDecimal estimatedValue = driedWeightKg.multiply(pricePerKg).setScale(2, RoundingMode.HALF_UP);
    BigDecimal pricePerBagGhs = pricePerKg.multiply(Units.KG_PER_BAG).setScale(2, RoundingMode.HALF_UP);
    Integer suggestedBags = driedWeightKg.divide(Units.KG_PER_BAG, 0, RoundingMode.HALF_UP).intValue();

    return new ValueEstimateResponse(
        freshWeightKg,
        driedWeightKg,
        suggestedBags,
        referencePricePerKg,
        pricePerBagGhs,
        gradeMultiplier,
        estimatedValue,
        CURRENCY);
  }

  public BigDecimal driedWeightKg(BigDecimal freshWeightKg) {
    return freshWeightKg.multiply(DRYING_YIELD_RATE).setScale(2, RoundingMode.HALF_UP);
  }

  private BigDecimal averageReferencePrice() {
    List<MarketPrice> prices = marketPriceRepository.findAll();
    if (prices.isEmpty()) {
      throw new IllegalStateException("No reference market prices are configured");
    }
    BigDecimal sum = prices.stream().map(MarketPrice::getPricePerKg).reduce(BigDecimal.ZERO, BigDecimal::add);
    return sum.divide(BigDecimal.valueOf(prices.size()), 2, RoundingMode.HALF_UP);
  }
}
