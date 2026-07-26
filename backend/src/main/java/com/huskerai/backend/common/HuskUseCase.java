package com.huskerai.backend.common;

import java.util.List;

/** Matches the mobile app's {@code HuskUseCase} union exactly. */
public enum HuskUseCase {
  FEED,
  BIOCHAR,
  OTHER;

  /** Grades A/B are feed-viable per {@link com.huskerai.backend.valorization.FeedRecommendationService}; C is compost/other only. */
  public static List<HuskUseCase> forGrade(HuskGrade grade) {
    return grade == HuskGrade.C ? List.of(OTHER) : List.of(FEED);
  }
}
