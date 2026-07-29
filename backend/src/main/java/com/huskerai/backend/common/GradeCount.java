package com.huskerai.backend.common;

/**
 * How many individually-classified husks came out as a given grade in one scan - shared between
 * {@code scan} (where the breakdown is produced/persisted) and {@code valorization} (where it
 * drives a weighted value estimate), the same reason {@link HuskGrade} itself lives here.
 */
public record GradeCount(HuskGrade grade, int count) {}
