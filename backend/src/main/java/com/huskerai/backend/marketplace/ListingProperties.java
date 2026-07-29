package com.huskerai.backend.marketplace;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * {@code gradeStaleAfterDays} is a conservative policy threshold, not a cited agronomic decay
 * curve (no real data exists for exactly how many days it takes a husk to drop a grade) - past
 * this many days since the listing's verifying scan, its grade is flagged stale and new orders
 * against it are blocked until the seller rescans. See {@code ListingService#rescan}.
 */
@ConfigurationProperties(prefix = "app.listing")
public record ListingProperties(int gradeStaleAfterDays) {}
