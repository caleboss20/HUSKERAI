package com.huskerai.backend.scan;

import com.huskerai.backend.common.GradeCount;
import com.huskerai.backend.common.HuskGrade;
import java.util.List;

public record InferenceResult(
    /** The dominant grade of {@code gradeBreakdown} (most individually-classified husks; ties
     * broken toward the lower grade) - kept as its own field so every existing single-grade
     * consumer (feed guidance, marketplace listings) needs no change. */
    HuskGrade grade,
    double confidence,
    int huskCount,
    double moistureEstimatePercent,
    /** Plausible fresh-weight estimate from the photo alone (husk count x per-husk weight, with
     * noise) - used as the scan's weight unless the farmer later corrects it via a manual weigh-in. */
    double estimatedFreshWeightKg,
    String modelVersion,
    /** Per-grade husk counts across every individually-classified husk in the scan (all photos
     * pooled together for a multi-shot pile). Never empty - a single-husk scan is just a
     * one-entry breakdown. */
    List<GradeCount> gradeBreakdown) {}
