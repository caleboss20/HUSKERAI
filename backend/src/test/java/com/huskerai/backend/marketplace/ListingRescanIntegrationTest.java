package com.huskerai.backend.marketplace;

import static org.assertj.core.api.Assertions.assertThat;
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
import com.huskerai.backend.scan.InferenceClient;
import com.huskerai.backend.scan.InferenceResult;
import com.huskerai.backend.scan.support.FixedInferenceClient;
import com.huskerai.backend.scan.support.MinioTestContainerConfig;
import com.huskerai.backend.scan.support.TestInferenceConfig;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Covers the marketplace-integrity behaviors added alongside grade decay handling: a farmer's
 * declared bag count overriding the AI's weight-derived default, the {@code gradeStale} /
 * {@code gradeVerifiedAt} fields being exposed correctly for a fresh listing, and the
 * {@code PATCH /listings/{id}/rescan} endpoint re-deriving grade/quantity/price from a new scan.
 * Uses the same default (non-negative) {@code app.listing.grade-stale-after-days} threshold as
 * production, so this shares the cached Spring context with {@link MarketplaceFlowIntegrationTest}.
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
class ListingRescanIntegrationTest {

  @Autowired private MockMvc mockMvc;
  @Autowired private JavaMailSender javaMailSender;
  @Autowired private InferenceClient inferenceClient;

  private final ObjectMapper objectMapper = new ObjectMapper();

  @BeforeEach
  void fixGradeToA() {
    ((FixedInferenceClient) inferenceClient)
        .setResult(
            new InferenceResult(
                HuskGrade.A, 0.92, 14, 18.5, 25.0, "test-fixed-v1", List.of(new GradeCount(HuskGrade.A, 14))));
  }

  @Test
  void farmerDeclaredBagsOverrideTheAiWeightEstimate() throws Exception {
    String farmerToken = registerVerifiedUser("FARMER");
    String scanId = createScan(farmerToken, "225");

    // freshWeight 225kg / 45kg-per-bag would AI-estimate 1 bag - the farmer declares 5 instead.
    MvcResult result =
        mockMvc
            .perform(
                post("/api/v1/listings")
                    .header("Authorization", "Bearer " + farmerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        """
                        {"direction":"SELLING","kind":"RAW_HUSK","scanId":"%s","pricePerBagGhs":90,"quantityBags":5}
                        """
                            .formatted(scanId)))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode listing = objectMapper.readTree(result.getResponse().getContentAsString());

    assertThat(listing.at("/data/quantityBags").asInt()).isEqualTo(5);
    assertThat(listing.at("/data/totalAskingPrice").asDouble()).isEqualTo(450.0);
  }

  @Test
  void freshListingIsNotStaleAndExposesTheWeightEstimate() throws Exception {
    String farmerToken = registerVerifiedUser("FARMER");
    String scanId = createScan(farmerToken, "225");
    JsonNode listing = createRawHuskListing(farmerToken, scanId, "90");

    assertThat(listing.at("/data/gradeStale").asBoolean()).isFalse();
    assertThat(listing.at("/data/gradeVerifiedAt").isMissingNode()).isFalse();
    assertThat(listing.at("/data/estimatedFreshWeightKg").asDouble()).isEqualTo(225.0);

    String listingId = listing.at("/data/id").asText();
    String manufacturerToken = registerVerifiedUser("MANUFACTURER");

    // Not stale - ordering succeeds.
    mockMvc
        .perform(
            post("/api/v1/listings/" + listingId + "/orders")
                .header("Authorization", "Bearer " + manufacturerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"quantityBags": 1}
                    """))
        .andExpect(status().isOk());
  }

  @Test
  void rescanReDerivesGradeAndQuantityFromANewScan() throws Exception {
    String farmerToken = registerVerifiedUser("FARMER");
    String scanId = createScan(farmerToken, "225");
    String listingId = createRawHuskListing(farmerToken, scanId, "90").at("/data/id").asText();

    // Simulate the husks having degraded since the original scan.
    ((FixedInferenceClient) inferenceClient)
        .setResult(
            new InferenceResult(
                HuskGrade.B, 0.85, 14, 22.0, 25.0, "test-fixed-v1", List.of(new GradeCount(HuskGrade.B, 14))));

    MockMultipartFile image =
        new MockMultipartFile("images", "husk.jpg", MediaType.IMAGE_JPEG_VALUE, "fake-image-bytes".getBytes());
    MvcResult rescanResult =
        mockMvc
            .perform(
                multipart(HttpMethod.PATCH, "/api/v1/listings/" + listingId + "/rescan")
                    .file(image)
                    .param("freshWeightKg", "225")
                    .header("Authorization", "Bearer " + farmerToken))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode rescanned = objectMapper.readTree(rescanResult.getResponse().getContentAsString());

    assertThat(rescanned.at("/data/grade").asText()).isEqualTo("B");
    assertThat(rescanned.at("/data/gradeStale").asBoolean()).isFalse();

    mockMvc
        .perform(get("/api/v1/listings/" + listingId).header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.grade").value("B"));
  }

  @Test
  void onlyTheOwnerCanRescanAListing() throws Exception {
    String farmerToken = registerVerifiedUser("FARMER");
    String otherFarmerToken = registerVerifiedUser("FARMER");
    String scanId = createScan(farmerToken, "225");
    String listingId = createRawHuskListing(farmerToken, scanId, "90").at("/data/id").asText();

    MockMultipartFile image =
        new MockMultipartFile("images", "husk.jpg", MediaType.IMAGE_JPEG_VALUE, "fake-image-bytes".getBytes());
    mockMvc
        .perform(
            multipart(HttpMethod.PATCH, "/api/v1/listings/" + listingId + "/rescan")
                .file(image)
                .header("Authorization", "Bearer " + otherFarmerToken))
        .andExpect(status().isForbidden());
  }

  private JsonNode createRawHuskListing(String farmerToken, String scanId, String pricePerBagGhs) throws Exception {
    MvcResult result =
        mockMvc
            .perform(
                post("/api/v1/listings")
                    .header("Authorization", "Bearer " + farmerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        """
                        {"direction":"SELLING","kind":"RAW_HUSK","scanId":"%s","pricePerBagGhs":%s}
                        """
                            .formatted(scanId, pricePerBagGhs)))
            .andExpect(status().isOk())
            .andReturn();
    return objectMapper.readTree(result.getResponse().getContentAsString());
  }

  private String createScan(String accessToken, String freshWeightKg) throws Exception {
    MockMultipartFile image =
        new MockMultipartFile("images", "husk.jpg", MediaType.IMAGE_JPEG_VALUE, "fake-image-bytes".getBytes());
    MvcResult result =
        mockMvc
            .perform(
                multipart("/api/v1/scans")
                    .file(image)
                    .param("freshWeightKg", freshWeightKg)
                    .header("Authorization", "Bearer " + accessToken))
            .andExpect(status().isOk())
            .andReturn();
    return objectMapper.readTree(result.getResponse().getContentAsString()).at("/data/id").asText();
  }

  /** Registers, verifies, then completes the post-verification role step (matching WhoAreYouScreen). */
  private String registerVerifiedUser(String role) throws Exception {
    String email = "rescan-test-" + UUID.randomUUID() + "@example.com";

    mockMvc
        .perform(
            post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"fullName":"Rescan Tester","email":"%s","password":"password123"}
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

    String accessToken =
        objectMapper
            .readTree(verifyResult.getResponse().getContentAsString())
            .at("/data/tokens/accessToken")
            .asText();

    MvcResult roleResult =
        mockMvc
            .perform(
                patch("/api/v1/users/me/role")
                    .header("Authorization", "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"role":"%s"}
                        """.formatted(role)))
            .andExpect(status().isOk())
            .andReturn();

    return objectMapper.readTree(roleResult.getResponse().getContentAsString()).at("/data/accessToken").asText();
  }

  private CapturingMailSender mailSender() {
    return (CapturingMailSender) javaMailSender;
  }
}
