package com.huskerai.backend.scan;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * {@code mode=mock} (default) needs nothing else configured - safe for local dev/tests without
 * the model-service running. {@code mode=http} calls the real grading/counting models via the
 * Python model-service (see {@link HttpInferenceClient}) at {@code modelServiceUrl}.
 */
@ConfigurationProperties(prefix = "app.inference")
public record InferenceProperties(String mode, String modelServiceUrl) {}
