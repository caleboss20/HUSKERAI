package com.huskerai.backend.scan;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.huskerai.backend.TestcontainersConfiguration;
import com.huskerai.backend.auth.support.CapturingMailSender;
import com.huskerai.backend.auth.support.TestMailConfig;
import com.huskerai.backend.common.GradeCount;
import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.scan.support.FixedInferenceClient;
import com.huskerai.backend.scan.support.MinioTestContainerConfig;
import com.huskerai.backend.scan.support.TestInferenceConfig;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * End-to-end coverage of the scan -> feed guidance -> value estimate journey against real
 * Postgres and a real MinIO container (see {@link MinioTestContainerConfig}), with the AI model
 * seam replaced by a deterministic {@link FixedInferenceClient} so grade-dependent assertions are
 * exact rather than probabilistic.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({
  TestcontainersConfiguration.class,
  MinioTestContainerConfig.class,
  TestMailConfig.class,
  TestInferenceConfig.class
})
class ScanFlowIntegrationTest {

  @Autowired private MockMvc mockMvc;
  @Autowired private JavaMailSender javaMailSender;
  @Autowired private InferenceClient inferenceClient;

  private final ObjectMapper objectMapper = new ObjectMapper();

  @Test
  void gradeAScanReturnsFeedGuidanceAndValueEstimate() throws Exception {
    fixedClient()
        .setResult(
            new InferenceResult(
                HuskGrade.A, 0.92, 14, 18.5, 25.0, "test-fixed-v1", List.of(new GradeCount(HuskGrade.A, 14))));
    String accessToken = registerVerifiedFarmer();

    MockMultipartFile image =
        new MockMultipartFile("images", "husk.jpg", MediaType.IMAGE_JPEG_VALUE, "fake-image-bytes".getBytes());

    MvcResult createResult =
        mockMvc
            .perform(
                multipart("/api/v1/scans")
                    .file(image)
                    .param("freshWeightKg", "50")
                    .header("Authorization", "Bearer " + accessToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.grade").value("A"))
            .andExpect(jsonPath("$.data.useCases[0]").value("FEED"))
            .andExpect(jsonPath("$.data.confidence").value(0.92))
            .andExpect(jsonPath("$.data.huskCount").value(14))
            .andExpect(jsonPath("$.data.imageUrl").isNotEmpty())
            .andExpect(jsonPath("$.data.feedGuidance.recommendations.length()").value(3))
            .andExpect(jsonPath("$.data.valueEstimate.freshWeightKg").value(50))
            .andExpect(jsonPath("$.data.valueEstimate.driedWeightKg").value(10.0))
            // seeded prices: MAIZE 4.50 + SOYA_BEAN_MEAL 9.50 -> avg 7.00 ; 10.00 * 7.00 * 1.00 = 70.00
            .andExpect(jsonPath("$.data.valueEstimate.estimatedValue").value(70.0))
            // pricePerBagGhs = pricePerKg (7.00) x 45
            .andExpect(jsonPath("$.data.valueEstimate.pricePerBagGhs").value(315.0))
            .andReturn();

    JsonNode created = objectMapper.readTree(createResult.getResponse().getContentAsString());
    String scanId = created.at("/data/id").asText();

    mockMvc
        .perform(get("/api/v1/scans/" + scanId).header("Authorization", "Bearer " + accessToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.grade").value("A"));

    mockMvc
        .perform(get("/api/v1/scans").header("Authorization", "Bearer " + accessToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.content[0].id").value(scanId));

    mockMvc
        .perform(
            patch("/api/v1/scans/" + scanId)
                .header("Authorization", "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"freshWeightKg": 100}
                    """))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.valueEstimate.driedWeightKg").value(20.0))
        .andExpect(jsonPath("$.data.valueEstimate.estimatedValue").value(140.0));
  }

  @Test
  void gradeCScanHasNoFeedRecommendationsButStillGetsAHeavilyDiscountedValue() throws Exception {
    fixedClient()
        .setResult(
            new InferenceResult(
                HuskGrade.C, 0.61, 9, 58.0, 20.0, "test-fixed-v1", List.of(new GradeCount(HuskGrade.C, 9))));
    String accessToken = registerVerifiedFarmer();

    MockMultipartFile image =
        new MockMultipartFile("images", "husk.jpg", MediaType.IMAGE_JPEG_VALUE, "fake-image-bytes".getBytes());

    mockMvc
        .perform(
            multipart("/api/v1/scans")
                .file(image)
                .param("freshWeightKg", "50")
                .header("Authorization", "Bearer " + accessToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.grade").value("C"))
        .andExpect(jsonPath("$.data.useCases[0]").value("OTHER"))
        .andExpect(jsonPath("$.data.feedGuidance.recommendations").isEmpty())
        .andExpect(jsonPath("$.data.feedGuidance.summary", org.hamcrest.Matchers.containsStringIgnoringCase("compost")))
        // 10.00 (dried) * 7.00 (avg price) * 0.25 = 17.50
        .andExpect(jsonPath("$.data.valueEstimate.estimatedValue").value(17.5));
  }

  @Test
  void aUserCannotAccessAnotherUsersScan() throws Exception {
    fixedClient()
        .setResult(
            new InferenceResult(
                HuskGrade.A, 0.9, 10, 20.0, 15.0, "test-fixed-v1", List.of(new GradeCount(HuskGrade.A, 10))));
    String ownerToken = registerVerifiedFarmer();

    MockMultipartFile image =
        new MockMultipartFile("images", "husk.jpg", MediaType.IMAGE_JPEG_VALUE, "fake-image-bytes".getBytes());
    MvcResult createResult =
        mockMvc
            .perform(multipart("/api/v1/scans").file(image).header("Authorization", "Bearer " + ownerToken))
            .andExpect(status().isOk())
            .andReturn();
    String scanId =
        objectMapper.readTree(createResult.getResponse().getContentAsString()).at("/data/id").asText();

    String otherUserToken = registerVerifiedFarmer();

    mockMvc
        .perform(get("/api/v1/scans/" + scanId).header("Authorization", "Bearer " + otherUserToken))
        .andExpect(status().isNotFound());
  }

  private String registerVerifiedFarmer() throws Exception {
    String email = "scan-test-" + UUID.randomUUID() + "@example.com";

    mockMvc
        .perform(
            post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"fullName":"Scan Tester","email":"%s","password":"password123"}
                    """
                        .formatted(email)))
        .andExpect(status().isOk());

    String code = mailSender().latestCodeFor(email);

    MvcResult verifyResult =
        mockMvc
            .perform(
                post("/api/v1/auth/otp/verify")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        """
                        {"email":"%s","code":"%s","purpose":"REGISTER"}
                        """
                            .formatted(email, code)))
            .andExpect(status().isOk())
            .andReturn();

    return objectMapper
        .readTree(verifyResult.getResponse().getContentAsString())
        .at("/data/tokens/accessToken")
        .asText();
  }

  private CapturingMailSender mailSender() {
    return (CapturingMailSender) javaMailSender;
  }

  private FixedInferenceClient fixedClient() {
    return (FixedInferenceClient) inferenceClient;
  }
}
