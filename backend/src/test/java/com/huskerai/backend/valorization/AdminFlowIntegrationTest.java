package com.huskerai.backend.valorization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.huskerai.backend.TestcontainersConfiguration;
import com.huskerai.backend.auth.support.CapturingMailSender;
import com.huskerai.backend.auth.support.TestMailConfig;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Covers the admin reference-data endpoints, including the bootstrap problem they depend on: the
 * only way to ever get an ADMIN account is {@link com.huskerai.backend.user.AdminSeeder}, since
 * registration refuses that role. This test logs in as the seeded default admin the same way any
 * real admin would.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, TestMailConfig.class})
class AdminFlowIntegrationTest {

  @Autowired private MockMvc mockMvc;
  @Autowired private JavaMailSender javaMailSender;

  private final ObjectMapper objectMapper = new ObjectMapper();

  @Test
  void seededAdminCanReadAndUpdateFeedRulesAndMarketPrices() throws Exception {
    String adminToken = loginAsSeededAdmin();

    MvcResult rulesResult =
        mockMvc
            .perform(get("/api/v1/admin/feed-rules").header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode rules = objectMapper.readTree(rulesResult.getResponse().getContentAsString()).at("/data");
    assertThat(rules).hasSize(6); // 3 animal types x grades A/B (grade C has no rows)
    String ruleId = rules.get(0).at("/id").asText();

    mockMvc
        .perform(
            patch("/api/v1/admin/feed-rules/" + ruleId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"maxInclusionRatePercent": 15, "processingMethod": "ALKALINE_TREATMENT", "notes": "updated by admin test"}
                    """))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.maxInclusionRatePercent").value(15.0))
        .andExpect(jsonPath("$.data.processingMethod").value("ALKALINE_TREATMENT"));

    MvcResult pricesResult =
        mockMvc
            .perform(get("/api/v1/admin/market-prices").header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode prices = objectMapper.readTree(pricesResult.getResponse().getContentAsString()).at("/data");
    assertThat(prices).hasSize(2);
    String priceId = prices.get(0).at("/id").asText();

    mockMvc
        .perform(
            patch("/api/v1/admin/market-prices/" + priceId)
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"pricePerKgGhs": 100, "source": "test override"}
                    """))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.pricePerKg").value(100.0))
        .andExpect(jsonPath("$.data.source").value("test override"));
  }

  @Test
  void nonAdminIsForbiddenFromAdminEndpoints() throws Exception {
    String farmerToken = registerVerifiedFarmer();

    mockMvc
        .perform(get("/api/v1/admin/feed-rules").header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isForbidden());
    mockMvc
        .perform(get("/api/v1/admin/market-prices").header("Authorization", "Bearer " + farmerToken))
        .andExpect(status().isForbidden());
  }

  private String loginAsSeededAdmin() throws Exception {
    String email = "admin@huskerai.app";
    mockMvc
        .perform(
            post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"%s","password":"ChangeMe123!"}
                    """.formatted(email)))
        .andExpect(status().isOk());

    String code = mailSender().latestCodeFor(email);

    MvcResult verifyResult =
        mockMvc
            .perform(
                post("/api/v1/auth/otp/verify")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        """
                        {"email":"%s","code":"%s","purpose":"LOGIN"}
                        """
                            .formatted(email, code)))
            .andExpect(status().isOk())
            .andReturn();

    return objectMapper
        .readTree(verifyResult.getResponse().getContentAsString())
        .at("/data/tokens/accessToken")
        .asText();
  }

  private String registerVerifiedFarmer() throws Exception {
    String email = "admin-test-farmer-" + UUID.randomUUID() + "@example.com";

    mockMvc
        .perform(
            post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"fullName":"Non Admin","email":"%s","password":"password123","role":"FARMER"}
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
}
