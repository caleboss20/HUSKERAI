package com.huskerai.backend.scan;

import java.util.List;

/**
 * Seam between the backend and cocoa pod husk grading inference. {@code images} is 1-to-N photos
 * of one scan - a single ordinary photo, or several shots of one husk pile taken to cover more
 * ground than one frame can - every individually-detected husk across all of them is pooled into
 * one {@link InferenceResult#gradeBreakdown()}.
 */
public interface InferenceClient {

  InferenceResult analyze(List<ScanImage> images);
}
