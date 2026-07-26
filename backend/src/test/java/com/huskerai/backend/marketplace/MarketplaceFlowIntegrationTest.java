package com.huskerai.backend.marketplace;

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
import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.scan.InferenceClient;
import com.huskerai.backend.scan.InferenceResult;
import com.huskerai.backend.scan.support.FixedInferenceClient;
import com.huskerai.backend.scan.support.MinioTestContainerConfig;
import com.huskerai.backend.scan.support.TestInferenceConfig;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * End-to-end coverage of the marketplace: farmer scans + lists a batch, a buyer orders it, and
 * the accept/reject/cancel/complete state machine (including listing reservation/release) is
 * exercised as real HTTP requests against real Postgres + MinIO, reusing the same test doubles
 * (fixed grade, captured OTP mail) established for the auth and scan flows.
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
class MarketplaceFlowIntegrationTest {

  @Autowired private MockMvc mockMvc;
  @Autowired private JavaMailSender javaMailSender;
  @Autowired private InferenceClient inferenceClient;

  private final ObjectMapper objectMapper = new ObjectMapper();

  @BeforeEach
  void fixGradeToA() {
    // The Spring test context (and its singleton InferenceClient bean) is cached and reused
    // across test classes that share this exact @Import set - e.g. ScanFlowIntegrationTest sets
    // it to grade C mid-suite. Reset explicitly rather than relying on execution order.
    ((FixedInferenceClient) inferenceClient)
        .setResult(new InferenceResult(HuskGrade.A, 0.92, 14, 18.5, "test-fixed-v1"));
  }

  @Test
  void fullListingAndOrderLifecycle_acceptThenComplete() throws Exception {
    String farmerToken = registerVerifiedUser("FARMER");
    String buyerToken = registerVerifiedUser("AGGREGATOR");

    String scanId = createScan(farmerToken, "50");
    JsonNode listing = createListing(farmerToken, scanId, "10");
    String listingId = listing.at("/data/id").asText();

    // grade A (fixed), freshWeight 50 -> dried 10.00kg ; price 10/kg -> asking 100.00
    org.assertj.core.api.Assertions.assertThat(listing.at("/data/quantityKg").asDouble()).isEqualTo(10.0);
    org.assertj.core.api.Assertions.assertThat(listing.at("/data/totalAskingPrice").asDouble()).isEqualTo(100.0);
    org.assertj.core.api.Assertions.assertThat(listing.at("/data/status").asText()).isEqualTo("LISTED");

    mockMvc
        .perform(get("/api/v1/listings").header("Authorization", "Bearer " + buyerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.content[0].id").value(listingId));

    MvcResult orderResult =
        mockMvc
            .perform(
                post("/api/v1/listings/" + listingId + "/orders")
                    .header("Authorization", "Bearer " + buyerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"message": "Interested in this batch"}
                        """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("PENDING"))
            .andExpect(jsonPath("$.data.viewerRole").value("BUYER"))
            .andExpect(jsonPath("$.data.totalPrice").value(100.0))
            .andReturn();
    String orderId = objectMapper.readTree(orderResult.getResponse().getContentAsString()).at("/data/id").asText();

    mockMvc
        .perform(get("/api/v1/listings/" + listingId).header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.status").value("RESERVED"));

    // A second buyer cannot order an already-reserved listing.
    String secondBuyerToken = registerVerifiedUser("MANUFACTURER");
    mockMvc
        .perform(
            post("/api/v1/listings/" + listingId + "/orders")
                .header("Authorization", "Bearer " + secondBuyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isConflict());

    // Buyer cannot accept their own order - only the seller can.
    mockMvc
        .perform(post("/api/v1/orders/" + orderId + "/accept").header("Authorization", "Bearer " + buyerToken))
        .andExpect(status().isForbidden());

    mockMvc
        .perform(post("/api/v1/orders/" + orderId + "/accept").header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.status").value("ACCEPTED"))
        .andExpect(jsonPath("$.data.viewerRole").value("SELLER"));

    mockMvc
        .perform(post("/api/v1/orders/" + orderId + "/complete").header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.status").value("COMPLETED"));

    mockMvc
        .perform(get("/api/v1/listings/" + listingId).header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.status").value("SOLD"));

    mockMvc
        .perform(get("/api/v1/orders").header("Authorization", "Bearer " + buyerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.content[0].viewerRole").value("BUYER"));

    mockMvc
        .perform(get("/api/v1/orders").header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.content[0].viewerRole").value("SELLER"));
  }

  @Test
  void rejectingAnOrderReturnsListingToListed() throws Exception {
    String farmerToken = registerVerifiedUser("FARMER");
    String buyerToken = registerVerifiedUser("AGGREGATOR");

    String scanId = createScan(farmerToken, "30");
    String listingId = createListing(farmerToken, scanId, "8").at("/data/id").asText();

    String orderId =
        placeOrder(buyerToken, listingId).at("/data/id").asText();

    mockMvc
        .perform(post("/api/v1/orders/" + orderId + "/reject").header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.status").value("REJECTED"));

    mockMvc
        .perform(get("/api/v1/listings/" + listingId).header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.status").value("LISTED"));
  }

  @Test
  void buyerCanCancelPendingOrderButSellerMustReject() throws Exception {
    String farmerToken = registerVerifiedUser("FARMER");
    String buyerToken = registerVerifiedUser("AGGREGATOR");

    String scanId = createScan(farmerToken, "30");
    String listingId = createListing(farmerToken, scanId, "8").at("/data/id").asText();
    String orderId = placeOrder(buyerToken, listingId).at("/data/id").asText();

    mockMvc
        .perform(post("/api/v1/orders/" + orderId + "/cancel").header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isForbidden());

    mockMvc
        .perform(post("/api/v1/orders/" + orderId + "/cancel").header("Authorization", "Bearer " + buyerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.status").value("CANCELLED"));

    mockMvc
        .perform(get("/api/v1/listings/" + listingId).header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.status").value("LISTED"));
  }

  @Test
  void nonOwnerCannotUpdateOrCancelListing() throws Exception {
    String farmerToken = registerVerifiedUser("FARMER");
    String otherFarmerToken = registerVerifiedUser("FARMER");

    String scanId = createScan(farmerToken, "30");
    String listingId = createListing(farmerToken, scanId, "8").at("/data/id").asText();

    mockMvc
        .perform(
            patch("/api/v1/listings/" + listingId)
                .header("Authorization", "Bearer " + otherFarmerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"pricePerKgGhs": 20}
                    """))
        .andExpect(status().isForbidden());

    mockMvc
        .perform(
            post("/api/v1/listings/" + listingId + "/cancel")
                .header("Authorization", "Bearer " + otherFarmerToken))
        .andExpect(status().isForbidden());
  }

  @Test
  void roleRestrictionsAreEnforced() throws Exception {
    String farmerToken = registerVerifiedUser("FARMER");
    String buyerToken = registerVerifiedUser("AGGREGATOR");

    // Buyers (aggregator/manufacturer) cannot create listings.
    mockMvc
        .perform(
            post("/api/v1/listings")
                .header("Authorization", "Bearer " + buyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"scanId":"%s","pricePerKgGhs":10}
                    """.formatted(UUID.randomUUID())))
        .andExpect(status().isForbidden());

    // Farmers cannot create orders.
    String scanId = createScan(farmerToken, "30");
    String listingId = createListing(farmerToken, scanId, "8").at("/data/id").asText();

    mockMvc
        .perform(
            post("/api/v1/listings/" + listingId + "/orders")
                .header("Authorization", "Bearer " + farmerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isForbidden());
  }

  private JsonNode placeOrder(String buyerToken, String listingId) throws Exception {
    MvcResult result =
        mockMvc
            .perform(
                post("/api/v1/listings/" + listingId + "/orders")
                    .header("Authorization", "Bearer " + buyerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{}"))
            .andExpect(status().isOk())
            .andReturn();
    return objectMapper.readTree(result.getResponse().getContentAsString());
  }

  private JsonNode createListing(String farmerToken, String scanId, String pricePerKgGhs) throws Exception {
    MvcResult result =
        mockMvc
            .perform(
                post("/api/v1/listings")
                    .header("Authorization", "Bearer " + farmerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        """
                        {"scanId":"%s","pricePerKgGhs":%s}
                        """
                            .formatted(scanId, pricePerKgGhs)))
            .andExpect(status().isOk())
            .andReturn();
    return objectMapper.readTree(result.getResponse().getContentAsString());
  }

  private String createScan(String accessToken, String freshWeightKg) throws Exception {
    MockMultipartFile image =
        new MockMultipartFile("image", "husk.jpg", MediaType.IMAGE_JPEG_VALUE, "fake-image-bytes".getBytes());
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

  private String registerVerifiedUser(String role) throws Exception {
    String email = "market-test-" + UUID.randomUUID() + "@example.com";

    mockMvc
        .perform(
            post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"fullName":"Market Tester","email":"%s","password":"password123","role":"%s"}
                    """
                        .formatted(email, role)))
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
}
