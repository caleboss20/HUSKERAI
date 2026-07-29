package com.huskerai.backend.scan;

/**
 * Compares two photos taken during one multi-shot pile scan to warn a farmer off re-photographing
 * a section they've already covered - prevents double-counting husks at the source, rather than
 * trying to detect and remove duplicates after the fact (unreliable: husks look too similar to
 * each other for appearance-based re-identification).
 */
public interface OverlapChecker {

  boolean isOverlapping(ScanImage image1, ScanImage image2);
}
