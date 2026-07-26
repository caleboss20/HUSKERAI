package com.huskerai.backend.scan;

/**
 * Seam between the backend and cocoa pod husk grading inference. Today the sole implementation is
 * {@link MockInferenceClient} - once the YOLOv8/EfficientNet-B0 models are trained, an
 * {@code HttpInferenceClient} calling a separate Python inference service can be added here
 * without any change to {@link ScanService} or the API contract.
 */
public interface InferenceClient {

  InferenceResult analyze(byte[] imageBytes, String contentType);
}
