package com.huskerai.backend.scan;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.client.MultipartBodyBuilder;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/** Calls model-service's {@code /overlap-check} - see {@link HttpInferenceClient} for why the
 * request factory is forced to plain HTTP/1.1. */
@Service
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.inference.mode", havingValue = "http")
public class HttpOverlapChecker implements OverlapChecker {

  private final InferenceProperties inferenceProperties;
  private RestClient restClient;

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

  private record OverlapResponse(boolean overlapping, int overlapScore) {}

  @Override
  public boolean isOverlapping(ScanImage image1, ScanImage image2) {
    MultipartBodyBuilder builder = new MultipartBodyBuilder();
    addPart(builder, "image1", image1);
    addPart(builder, "image2", image2);

    OverlapResponse response =
        client()
            .post()
            .uri("/overlap-check")
            .contentType(MediaType.MULTIPART_FORM_DATA)
            .body(builder.build())
            .retrieve()
            .body(OverlapResponse.class);

    return response != null && response.overlapping();
  }

  private void addPart(MultipartBodyBuilder builder, String name, ScanImage image) {
    builder
        .part(
            name,
            new ByteArrayResource(image.bytes()) {
              @Override
              public String getFilename() {
                return "scan.jpg";
              }
            })
        .contentType(MediaType.parseMediaType(image.contentType()));
  }
}
