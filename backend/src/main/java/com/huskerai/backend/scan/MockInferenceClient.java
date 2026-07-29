package com.huskerai.backend.scan;

import com.huskerai.backend.common.GradeCount;
import com.huskerai.backend.common.HuskGrade;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

/**
 * Stand-in for the real YOLOv8 (husk counting) + EfficientNet-B0 (grading) pipeline. Returns
 * plausible, grade-correlated values so the rest of the system (feed recommendations, value
 * estimation, the mobile app) can be built and demoed without the model-service running - the
 * default, so a fresh checkout / test run needs no extra setup. Set {@code app.inference.mode} to
 * {@code http} (see {@link HttpInferenceClient}) to use the real trained models instead.
 */
@Service
@ConditionalOnProperty(name = "app.inference.mode", havingValue = "mock", matchIfMissing = true)
public class MockInferenceClient implements InferenceClient {

  private static final String MODEL_VERSION = "mock-v0.1";

  private final SecureRandom random = new SecureRandom();

  @Override
  public InferenceResult analyze(List<ScanImage> images) {
    HuskGrade grade = HuskGrade.values()[random.nextInt(HuskGrade.values().length)];

    double confidence =
        switch (grade) {
          case A -> 0.85 + random.nextDouble() * 0.14;
          case B -> 0.70 + random.nextDouble() * 0.20;
          case C -> 0.55 + random.nextDouble() * 0.25;
        };

    double moisturePercent =
        switch (grade) {
          case A -> 10 + random.nextDouble() * 15; // 10-25%
          case B -> 25 + random.nextDouble() * 20; // 25-45%
          case C -> 45 + random.nextDouble() * 30; // 45-75%
        };

    // More photos in the batch -> a plausibly bigger pile, same as the real per-image pooling.
    int huskCount = (5 + random.nextInt(40)) * Math.max(1, images.size());

    // ~0.35-0.5kg fresh weight per husk, so a photo's estimate scales with how many are in frame.
    double perHuskWeightKg = 0.35 + random.nextDouble() * 0.15;
    double estimatedFreshWeightKg = huskCount * perHuskWeightKg;

    List<GradeCount> gradeBreakdown = fabricateBreakdown(grade, huskCount);

    return new InferenceResult(
        grade,
        round2(confidence),
        huskCount,
        round2(moisturePercent),
        round2(estimatedFreshWeightKg),
        MODEL_VERSION,
        gradeBreakdown);
  }

  /** A realistic-looking pile is mostly the dominant grade with a few strays of one other. */
  private List<GradeCount> fabricateBreakdown(HuskGrade dominant, int huskCount) {
    List<GradeCount> breakdown = new ArrayList<>();
    int strayCount = huskCount > 5 ? random.nextInt(Math.min(4, huskCount / 3) + 1) : 0;
    breakdown.add(new GradeCount(dominant, huskCount - strayCount));
    if (strayCount > 0) {
      HuskGrade strayGrade = HuskGrade.values()[(dominant.ordinal() + 1) % HuskGrade.values().length];
      breakdown.add(new GradeCount(strayGrade, strayCount));
    }
    return breakdown;
  }

  private double round2(double value) {
    return Math.round(value * 100) / 100.0;
  }
}
