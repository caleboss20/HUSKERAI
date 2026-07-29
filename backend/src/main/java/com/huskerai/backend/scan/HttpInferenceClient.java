package com.huskerai.backend.scan;

import com.huskerai.backend.common.GradeCount;
import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.common.exception.BadRequestException;
import java.security.SecureRandom;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.client.MultipartBodyBuilder;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/**
 * Calls the real grading (EfficientNet-B0) and counting (YOLOv8) models, served by a small Python
 * model-service (see {@code model-service/} at the repo root) over HTTP - kept as a separate
 * process rather than embedded in the JVM because TensorFlow Lite's Java bindings are Android-
 * targeted (AAR packaging) and unreliable on a plain server JVM; the model-service drives both
 * models via a raw {@code tf.lite.Interpreter} directly.
 *
 * <p>The model-service only returns what the trained models actually predict (grade, confidence,
 * husk count, per-grade breakdown) - moisture% and estimated weight have no trained model behind
 * them (no labeled training data exists for either), so those stay a documented heuristic here,
 * the same one {@link MockInferenceClient} already used, correlated with the now-real
 * grade/husk-count.
 *
 * <p>{@code images} may be more than one photo (a husk pile that doesn't fit in one frame) -
 * model-service localizes and classifies each individual husk across all of them and pools the
 * results into one {@link InferenceResult#gradeBreakdown()}; the top-level {@code grade} is
 * whichever grade has the most husks.
 *
 * <p>The grading model has no "not a husk" class - it's a plain 3-way softmax, so it always picks
 * the closest of A/B/C even for an unrelated photo. model-service rejects predictions below a
 * confidence threshold with a 422, translated here into a {@link BadRequestException} - an honest
 * interim mitigation (a confidently-wrong prediction can still slip through), not a real fix. The
 * real fix is a trained 4th "not_a_husk" class, documented as a follow-up.
 */
@Service
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.inference.mode", havingValue = "http")
public class HttpInferenceClient implements InferenceClient {

  private static final String MODEL_VERSION = "efficientnet-b0-v1+yolov8n-v1";

  private final InferenceProperties inferenceProperties;
  private final SecureRandom random = new SecureRandom();
  private RestClient restClient;

  // Built directly rather than injecting RestClient.Builder - this app's Spring Boot 4.1 setup
  // (spring-boot-starter-webmvc, no separate REST-client starter) doesn't autoconfigure that bean,
  // and a single manually-built client per service is all this class needs anyway. Request factory
  // is forced to SimpleClientHttpRequestFactory (plain HTTP/1.1 via HttpURLConnection) because the
  // JDK HttpClient RestClient defaults to attempting an HTTP/2 cleartext upgrade that
  // model-service's uvicorn/h11 server doesn't handle, corrupting the multipart request.
  private RestClient client() {
    if (restClient == null) {
      restClient =
          RestClient.builder()
              .baseUrl(inferenceProperties.modelServiceUrl())
              .requestFactory(new SimpleClientHttpRequestFactory())
              .build();
    }
    return restClient;
  }

  private record ModelServiceGradeBreakdownEntry(String grade, int count) {}

  private record ModelServiceResponse(
      String grade, double confidence, int huskCount, List<ModelServiceGradeBreakdownEntry> gradeBreakdown) {}

  @Override
  public InferenceResult analyze(List<ScanImage> images) {
    MultipartBodyBuilder builder = new MultipartBodyBuilder();
    for (ScanImage image : images) {
      builder
          .part(
              "images",
              new ByteArrayResource(image.bytes()) {
                @Override
                public String getFilename() {
                  return "scan.jpg";
                }
              })
          .contentType(MediaType.parseMediaType(image.contentType()));
    }

    ModelServiceResponse response =
        client()
            .post()
            .uri("/infer")
            .contentType(MediaType.MULTIPART_FORM_DATA)
            .body(builder.build())
            .retrieve()
            .onStatus(
                HttpStatusCode::isError,
                (req, res) -> {
                  // model-service returns 422 specifically when the grading model's confidence
                  // is too low to trust - most often because the photo isn't a cocoa husk at all.
                  // Anything else (5xx, other 4xx) is a genuine backend/model-service problem, not
                  // a "bad photo" - surfaced as a generic bad request rather than silently grading.
                  if (res.getStatusCode().value() == 422) {
                    throw new BadRequestException(
                        "No cocoa husk detected in this photo - please retake with the husk"
                            + " clearly visible and well-lit.");
                  }
                  throw new IllegalStateException(
                      "model-service request failed: " + res.getStatusCode());
                })
            .body(ModelServiceResponse.class);

    if (response == null) {
      throw new IllegalStateException("model-service returned an empty response");
    }

    HuskGrade grade = HuskGrade.valueOf(response.grade());
    int huskCount = response.huskCount();
    List<GradeCount> gradeBreakdown =
        response.gradeBreakdown().stream()
            .map(entry -> new GradeCount(HuskGrade.valueOf(entry.grade()), entry.count()))
            .toList();

    double moisturePercent =
        switch (grade) {
          case A -> 10 + random.nextDouble() * 15; // 10-25%
          case B -> 25 + random.nextDouble() * 20; // 25-45%
          case C -> 45 + random.nextDouble() * 30; // 45-75%
        };
    // ~0.35-0.5kg fresh weight per husk, so the estimate scales with how many the counting model found.
    double perHuskWeightKg = 0.35 + random.nextDouble() * 0.15;
    double estimatedFreshWeightKg = huskCount * perHuskWeightKg;

    return new InferenceResult(
        grade,
        round2(response.confidence()),
        huskCount,
        round2(moisturePercent),
        round2(estimatedFreshWeightKg),
        MODEL_VERSION,
        gradeBreakdown);
  }

  private double round2(double value) {
    return Math.round(value * 100) / 100.0;
  }
}
