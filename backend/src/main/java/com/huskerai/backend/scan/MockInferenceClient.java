package com.huskerai.backend.scan;

import com.huskerai.backend.common.HuskGrade;
import java.security.SecureRandom;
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
  public InferenceResult analyze(byte[] imageBytes, String contentType) {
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

    int huskCount = 5 + random.nextInt(40);

    // ~0.35-0.5kg fresh weight per husk, so a photo's estimate scales with how many are in frame.
    double perHuskWeightKg = 0.35 + random.nextDouble() * 0.15;
    double estimatedFreshWeightKg = huskCount * perHuskWeightKg;

    return new InferenceResult(
        grade,
        round2(confidence),
        huskCount,
        round2(moisturePercent),
        round2(estimatedFreshWeightKg),
        MODEL_VERSION);
  }

  private double round2(double value) {
    return Math.round(value * 100) / 100.0;
  }
}
