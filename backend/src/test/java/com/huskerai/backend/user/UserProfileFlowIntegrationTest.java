package com.huskerai.backend.user;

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
import com.huskerai.backend.scan.support.MinioTestContainerConfig;
import java.util.UUID;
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
 * Covers the post-verification onboarding journey the mobile app actually walks a new user
 * through: WhoAreYouScreen (role), EndBuyerCategoryScreen (end_buyer only), then
 * CompleteProfileScreen (rich profile + optional Ghana Card photo).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, MinioTestContainerConfig.class, TestMailConfig.class})
class UserProfileFlowIntegrationTest {

  @Autowired private MockMvc mockMvc;
  @Autowired private JavaMailSender javaMailSender;

  private final ObjectMapper objectMapper = new ObjectMapper();

  @Test
  void endBuyerCompletesRoleCategoryAndProfileWithGhanaCardPhoto() throws Exception {
    String accessToken = registerVerifiedUser();

    MvcResult roleResult =
        mockMvc
            .perform(
                patch("/api/v1/users/me/role")
                    .header("Authorization", "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"role":"END_BUYER"}
                        """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.user.role").value("END_BUYER"))
            .andExpect(jsonPath("$.data.user.profileCompleted").value(false))
            .andReturn();
    accessToken =
        objectMapper.readTree(roleResult.getResponse().getContentAsString()).at("/data/accessToken").asText();

    mockMvc
        .perform(
            patch("/api/v1/users/me/end-buyer-category")
                .header("Authorization", "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"category":"POULTRY_FARMER"}
                    """))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.endBuyerCategory").value("POULTRY_FARMER"));

    mockMvc
        .perform(get("/api/v1/users/me/profile").header("Authorization", "Bearer " + accessToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.completed").value(false))
        .andExpect(jsonPath("$.data.verified").value(false));

    MockMultipartFile ghanaCard =
        new MockMultipartFile("ghanaCardImage", "card.jpg", MediaType.IMAGE_JPEG_VALUE, "fake-card-bytes".getBytes());

    MvcResult profileResult =
        mockMvc
            .perform(
                multipart(HttpMethod.PUT, "/api/v1/users/me/profile")
                    .file(ghanaCard)
                    .param("phone", "0244000000")
                    .param("whatsapp", "0244000000")
                    .param("region", "Ashanti")
                    .param("town", "Kumasi")
                    .param("businessName", "Kumasi Poultry Farm")
                    .param("ghanaCardNumber", "GHA-000000000-0")
                    .param("showContactOnMarket", "true")
                    .header("Authorization", "Bearer " + accessToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.completed").value(true))
            .andExpect(jsonPath("$.data.verified").value(true))
            .andExpect(jsonPath("$.data.businessName").value("Kumasi Poultry Farm"))
            .andExpect(jsonPath("$.data.ghanaCardImageUrl").isNotEmpty())
            .andReturn();

    JsonNode profile = objectMapper.readTree(profileResult.getResponse().getContentAsString());
    org.assertj.core.api.Assertions.assertThat(profile.at("/data/region").asText()).isEqualTo("Ashanti");

    mockMvc
        .perform(get("/api/v1/users/me").header("Authorization", "Bearer " + accessToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.profileCompleted").value(true));
  }

  @Test
  void onlyEndBuyersCanSetAnEndBuyerCategory() throws Exception {
    String accessToken = registerVerifiedUser();

    mockMvc
        .perform(
            patch("/api/v1/users/me/role")
                .header("Authorization", "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"role":"FARMER"}
                    """))
        .andExpect(status().isOk());

    mockMvc
        .perform(
            patch("/api/v1/users/me/end-buyer-category")
                .header("Authorization", "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"category":"POULTRY_FARMER"}
                    """))
        .andExpect(status().isBadRequest());
  }

  private String registerVerifiedUser() throws Exception {
    String email = "profile-test-" + UUID.randomUUID() + "@example.com";

    mockMvc
        .perform(
            post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"fullName":"Profile Tester","email":"%s","password":"password123"}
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
