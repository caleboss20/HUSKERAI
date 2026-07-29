package com.huskerai.backend.marketplace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Verification-staleness is time-based ({@code listing.scan.createdAt} vs. a configured
 * threshold), so it can't be exercised with the production default (a freshly-created scan is
 * never stale). This class overrides {@code app.listing.grade-stale-after-days} to a negative
 * value so the staleness cutoff sits in the future and every scan is immediately "stale" - a
 * cheap, deterministic way to drive the code path without needing a manipulable clock. Runs in
 * its own Spring context (the property override forces a fresh context) so it can't affect the
 * shared-context tests in {@link MarketplaceFlowIntegrationTest} / {@link ListingRescanIntegrationTest}.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = "app.listing.grade-stale-after-days=-1")
@Import({
  TestcontainersConfiguration.class,
  MinioTestContainerConfig.class,
  TestMailConfig.class,
  TestInferenceConfig.class
})
class StaleListingBlocksOrdersIntegrationTest {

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
  void staleListingIsFlaggedAndBlocksNewOrders() throws Exception {
    String farmerToken = registerVerifiedUser("FARMER");
    String scanId = createScan(farmerToken, "225");
    JsonNode listing = createRawHuskListing(farmerToken, scanId, "90");

    assertThat(listing.at("/data/gradeStale").asBoolean()).isTrue();

    String listingId = listing.at("/data/id").asText();
    String manufacturerToken = registerVerifiedUser("MANUFACTURER");

    mockMvc
        .perform(
            post("/api/v1/listings/" + listingId + "/orders")
                .header("Authorization", "Bearer " + manufacturerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"quantityBags": 1}
                    """))
        .andExpect(status().isBadRequest());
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
    String email = "stale-test-" + UUID.randomUUID() + "@example.com";

    mockMvc
        .perform(
            post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"fullName":"Stale Tester","email":"%s","password":"password123"}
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
