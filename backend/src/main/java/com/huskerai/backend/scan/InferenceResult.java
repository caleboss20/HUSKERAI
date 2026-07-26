package com.huskerai.backend.scan;

import com.huskerai.backend.common.HuskGrade;

public record InferenceResult(
    HuskGrade grade,
    double confidence,
    int huskCount,
    double moistureEstimatePercent,
    String modelVersion) {}
