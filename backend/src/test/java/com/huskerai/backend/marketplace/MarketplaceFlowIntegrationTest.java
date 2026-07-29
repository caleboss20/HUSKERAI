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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * End-to-end coverage of the marketplace: a farmer scans + lists a raw-husk batch, a manufacturer
 * orders it, and the accept/reject/cancel/complete state machine (including listing
 * reservation/release) is exercised as real HTTP requests against real Postgres + MinIO, reusing
 * the same test doubles (fixed grade, captured OTP mail) established for the auth and scan flows.
 * Also covers the reversed trade direction (a manufacturer's standing buy offer, fulfilled by a
 * farmer) and a manufacturer's processed-goods listing bought by an end_buyer, since both are new.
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
        .setResult(
            new InferenceResult(
                HuskGrade.A, 0.92, 14, 18.5, 25.0, "test-fixed-v1", List.of(new GradeCount(HuskGrade.A, 14))));
  }

  @Test
  void fullListingAndOrderLifecycle_acceptThenComplete() throws Exception {
    String farmerToken = registerVerifiedUser("FARMER");
    String manufacturerToken = registerVerifiedUser("MANUFACTURER");

    String scanId = createScan(farmerToken, "225");
    JsonNode listing = createRawHuskListing(farmerToken, scanId, "90");
    String listingId = listing.at("/data/id").asText();

    // grade A (fixed), freshWeight 225 -> dried 45.00kg (1 bag) ; 90/bag -> asking 90.00
    org.assertj.core.api.Assertions.assertThat(listing.at("/data/quantityBags").asInt()).isEqualTo(1);
    org.assertj.core.api.Assertions.assertThat(listing.at("/data/totalAskingPrice").asDouble()).isEqualTo(90.0);
    org.assertj.core.api.Assertions.assertThat(listing.at("/data/status").asText()).isEqualTo("LISTED");
    org.assertj.core.api.Assertions.assertThat(listing.at("/data/direction").asText()).isEqualTo("SELLING");
    org.assertj.core.api.Assertions.assertThat(listing.at("/data/kind").asText()).isEqualTo("RAW_HUSK");

    mockMvc
        .perform(get("/api/v1/listings").header("Authorization", "Bearer " + manufacturerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.content[0].id").value(listingId));

    MvcResult orderResult =
        mockMvc
            .perform(
                post("/api/v1/listings/" + listingId + "/orders")
                    .header("Authorization", "Bearer " + manufacturerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"quantityBags": 1, "message": "Interested in this batch"}
                        """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("PENDING"))
            .andExpect(jsonPath("$.data.viewerRole").value("BUYER"))
            .andExpect(jsonPath("$.data.totalPrice").value(90.0))
            .andReturn();
    String orderId = objectMapper.readTree(orderResult.getResponse().getContentAsString()).at("/data/id").asText();

    mockMvc
        .perform(get("/api/v1/listings/" + listingId).header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.status").value("RESERVED"));

    // A second manufacturer cannot order an already-reserved listing.
    String secondManufacturerToken = registerVerifiedUser("MANUFACTURER");
    mockMvc
        .perform(
            post("/api/v1/listings/" + listingId + "/orders")
                .header("Authorization", "Bearer " + secondManufacturerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"quantityBags": 1}
                    """))
        .andExpect(status().isConflict());

    // Buyer cannot accept their own order - only the seller can.
    mockMvc
        .perform(post("/api/v1/orders/" + orderId + "/accept").header("Authorization", "Bearer " + manufacturerToken))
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
        .perform(get("/api/v1/orders").header("Authorization", "Bearer " + manufacturerToken))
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
    String manufacturerToken = registerVerifiedUser("MANUFACTURER");

    String scanId = createScan(farmerToken, "225");
    String listingId = createRawHuskListing(farmerToken, scanId, "90").at("/data/id").asText();
    String orderId = placeOrder(manufacturerToken, listingId, 1).at("/data/id").asText();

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
    String manufacturerToken = registerVerifiedUser("MANUFACTURER");

    String scanId = createScan(farmerToken, "225");
    String listingId = createRawHuskListing(farmerToken, scanId, "90").at("/data/id").asText();
    String orderId = placeOrder(manufacturerToken, listingId, 1).at("/data/id").asText();

    mockMvc
        .perform(post("/api/v1/orders/" + orderId + "/cancel").header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isForbidden());

    mockMvc
        .perform(post("/api/v1/orders/" + orderId + "/cancel").header("Authorization", "Bearer " + manufacturerToken))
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

    String scanId = createScan(farmerToken, "225");
    String listingId = createRawHuskListing(farmerToken, scanId, "90").at("/data/id").asText();

    mockMvc
        .perform(
            patch("/api/v1/listings/" + listingId)
                .header("Authorization", "Bearer " + otherFarmerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"pricePerBagGhs": 100}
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
    String manufacturerToken = registerVerifiedUser("MANUFACTURER");
    String endBuyerToken = registerVerifiedUser("END_BUYER");

    // End buyers cannot create any kind of listing.
    mockMvc
        .perform(
            post("/api/v1/listings")
                .header("Authorization", "Bearer " + endBuyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"direction":"SELLING","kind":"PROCESSED","productType":"Feed","pricePerBagGhs":10,"quantityBags":5}
                    """))
        .andExpect(status().isForbidden());

    // Farmers cannot create a standing buy offer (that's a manufacturer action).
    mockMvc
        .perform(
            post("/api/v1/listings")
                .header("Authorization", "Bearer " + farmerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"direction":"BUYING","kind":"RAW_HUSK","grade":"A","pricePerBagGhs":90}
                    """))
        .andExpect(status().isForbidden());

    // Another farmer cannot order a farmer's raw-husk listing - only a manufacturer can buy it.
    String scanId = createScan(farmerToken, "225");
    String listingId = createRawHuskListing(farmerToken, scanId, "90").at("/data/id").asText();
    String otherFarmerToken = registerVerifiedUser("FARMER");

    mockMvc
        .perform(
            post("/api/v1/listings/" + listingId + "/orders")
                .header("Authorization", "Bearer " + otherFarmerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"quantityBags": 1}
                    """))
        .andExpect(status().isForbidden());

    // Sanity: the manufacturer created above genuinely can order it.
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
  void farmerCanSellIntoManufacturersStandingBuyOffer_reversingBuyerAndSeller() throws Exception {
    String manufacturerToken = registerVerifiedUser("MANUFACTURER");
    String farmerToken = registerVerifiedUser("FARMER");

    MvcResult offerResult =
        mockMvc
            .perform(
                post("/api/v1/listings")
                    .header("Authorization", "Bearer " + manufacturerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"direction":"BUYING","kind":"RAW_HUSK","grade":"A","pricePerBagGhs":80}
                        """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.direction").value("BUYING"))
            .andExpect(jsonPath("$.data.quantityBags").doesNotExist())
            .andReturn();
    String offerId = objectMapper.readTree(offerResult.getResponse().getContentAsString()).at("/data/id").asText();

    // An end_buyer cannot sell into it - only a farmer can.
    String endBuyerToken = registerVerifiedUser("END_BUYER");
    mockMvc
        .perform(
            post("/api/v1/listings/" + offerId + "/orders")
                .header("Authorization", "Bearer " + endBuyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"quantityBags": 3}
                    """))
        .andExpect(status().isForbidden());

    MvcResult orderResult =
        mockMvc
            .perform(
                post("/api/v1/listings/" + offerId + "/orders")
                    .header("Authorization", "Bearer " + farmerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"quantityBags": 3}
                        """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.status").value("PENDING"))
            // The farmer is providing the goods here, so they're the seller, even though they
            // called the "create order" endpoint against the manufacturer's own listing.
            .andExpect(jsonPath("$.data.viewerRole").value("SELLER"))
            .andReturn();

    JsonNode order = objectMapper.readTree(orderResult.getResponse().getContentAsString());
    org.assertj.core.api.Assertions.assertThat(order.at("/data/quantityBags").asInt()).isEqualTo(3);

    mockMvc
        .perform(get("/api/v1/orders").header("Authorization", "Bearer " + manufacturerToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.content[0].viewerRole").value("BUYER"));
  }

  @Test
  void endBuyerCanOrderAManufacturersProcessedGoodsListing() throws Exception {
    String manufacturerToken = registerVerifiedUser("MANUFACTURER");
    String endBuyerToken = registerVerifiedUser("END_BUYER");

    MvcResult listingResult =
        mockMvc
            .perform(
                post("/api/v1/listings")
                    .header("Authorization", "Bearer " + manufacturerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"direction":"SELLING","kind":"PROCESSED","productType":"Poultry feed","pricePerBagGhs":120,"quantityBags":10}
                        """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.productType").value("Poultry feed"))
            .andExpect(jsonPath("$.data.quantityBags").value(10))
            .andReturn();
    String listingId = objectMapper.readTree(listingResult.getResponse().getContentAsString()).at("/data/id").asText();

    // A farmer cannot buy processed goods - only an end_buyer can.
    String farmerToken = registerVerifiedUser("FARMER");
    mockMvc
        .perform(
            post("/api/v1/listings/" + listingId + "/orders")
                .header("Authorization", "Bearer " + farmerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"quantityBags": 2}
                    """))
        .andExpect(status().isForbidden());

    mockMvc
        .perform(
            post("/api/v1/listings/" + listingId + "/orders")
                .header("Authorization", "Bearer " + endBuyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"quantityBags": 2}
                    """))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.viewerRole").value("BUYER"))
        .andExpect(jsonPath("$.data.totalPrice").value(240.0));
  }

  private JsonNode placeOrder(String buyerToken, String listingId, int quantityBags) throws Exception {
    MvcResult result =
        mockMvc
            .perform(
                post("/api/v1/listings/" + listingId + "/orders")
                    .header("Authorization", "Bearer " + buyerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"quantityBags": %d}
                        """.formatted(quantityBags)))
            .andExpect(status().isOk())
            .andReturn();
    return objectMapper.readTree(result.getResponse().getContentAsString());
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
    String email = "market-test-" + UUID.randomUUID() + "@example.com";

    mockMvc
        .perform(
            post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"fullName":"Market Tester","email":"%s","password":"password123"}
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

    // The old access token's role claim is stale the instant the role changes - use the fresh
    // token pair the endpoint returns instead of continuing with the pre-role-assignment one.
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
