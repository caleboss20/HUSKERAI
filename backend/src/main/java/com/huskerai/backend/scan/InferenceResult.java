package com.huskerai.backend.scan;

import com.huskerai.backend.common.HuskGrade;

public record InferenceResult(
    HuskGrade grade,
    double confidence,
    int huskCount,
    double moistureEstimatePercent,
    /** Plausible fresh-weight estimate from the photo alone (husk count x per-husk weight, with
     * noise) - used as the scan's weight unless the farmer later corrects it via a manual weigh-in. */
    double estimatedFreshWeightKg,
    String modelVersion) {}
