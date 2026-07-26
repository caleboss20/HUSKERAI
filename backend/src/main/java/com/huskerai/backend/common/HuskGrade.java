package com.huskerai.backend.common;

/**
 * Cocoa pod husk quality grade, per the CRIG-informed grading scheme: A = fresh/high-quality,
 * B = moderately dried/acceptable, C = degraded/compost-only. Shared across the scan (where a
 * grade is produced), valorization (where it drives feed/value rules), and marketplace (where a
 * listing carries the grade of the batch) modules.
 */
public enum HuskGrade {
  A,
  B,
  C
}
