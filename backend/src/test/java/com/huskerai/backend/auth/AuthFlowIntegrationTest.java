package com.huskerai.backend.auth;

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
 * End-to-end coverage of the auth journey against a real Postgres (Testcontainers) and the real
 * security filter chain - OTP codes are captured from a fake {@link JavaMailSender} rather than
 * ever being exposed through the API itself.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, TestMailConfig.class})
class AuthFlowIntegrationTest {

  @Autowired private MockMvc mockMvc;
  @Autowired private JavaMailSender javaMailSender;

  private final ObjectMapper objectMapper = new ObjectMapper();

  @Test
  void fullRegisterVerifyProfileRefreshLogoutJourney() throws Exception {
    String email = uniqueEmail();

    mockMvc
        .perform(
            post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"fullName":"Ama Owusu","email":"%s","password":"password123"}
                    """
                        .formatted(email)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.purpose").value("REGISTER"));

    String registerCode = mailSender().latestCodeFor(email);

    MvcResult verifyResult =
        mockMvc
            .perform(
                post("/api/v1/auth/otp/verify")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        """
                        {"email":"%s","code":"%s","purpose":"REGISTER"}
                        """
                            .formatted(email, registerCode)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.tokens.accessToken").isNotEmpty())
            .andExpect(jsonPath("$.data.tokens.user.status").value("ACTIVE"))
            .andExpect(jsonPath("$.data.resetToken").doesNotExist())
            .andReturn();

    JsonNode verifyJson = objectMapper.readTree(verifyResult.getResponse().getContentAsString());
    String accessToken = verifyJson.at("/data/tokens/accessToken").asText();
    String refreshToken = verifyJson.at("/data/tokens/refreshToken").asText();

    mockMvc
        .perform(get("/api/v1/users/me").header("Authorization", "Bearer " + accessToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.email").value(email))
        .andExpect(jsonPath("$.data.role").doesNotExist());

    // Role is collected post-verification (WhoAreYouScreen), not at registration - the endpoint
    // returns a fresh token pair since the old access token's role claim would otherwise be stale.
    MvcResult roleResult =
        mockMvc
            .perform(
                patch("/api/v1/users/me/role")
                    .header("Authorization", "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"role":"FARMER"}
                        """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.user.role").value("FARMER"))
            .andReturn();
    accessToken =
        objectMapper.readTree(roleResult.getResponse().getContentAsString()).at("/data/accessToken").asText();

    mockMvc
        .perform(get("/api/v1/users/me").header("Authorization", "Bearer " + accessToken))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.role").value("FARMER"));

    mockMvc.perform(get("/api/v1/users/me")).andExpect(status().isUnauthorized());

    MvcResult refreshResult =
        mockMvc
            .perform(
                post("/api/v1/auth/refresh")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"refreshToken":"%s"}
                        """.formatted(refreshToken)))
            .andExpect(status().isOk())
            .andReturn();
    JsonNode refreshJson = objectMapper.readTree(refreshResult.getResponse().getContentAsString());
    String newAccessToken = refreshJson.at("/data/accessToken").asText();
    String newRefreshToken = refreshJson.at("/data/refreshToken").asText();

    // Rotation: the old refresh token is now dead.
    mockMvc
        .perform(
            post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"refreshToken":"%s"}
                    """.formatted(refreshToken)))
        .andExpect(status().isUnauthorized());

    mockMvc
        .perform(
            post("/api/v1/auth/logout")
                .header("Authorization", "Bearer " + newAccessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"refreshToken":"%s"}
                    """.formatted(newRefreshToken)))
        .andExpect(status().isOk());

    mockMvc
        .perform(
            post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"refreshToken":"%s"}
                    """.formatted(newRefreshToken)))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void loginRequiresOtpAndRejectsWrongPassword() throws Exception {
    String email = uniqueEmail();
    registerAndActivate(email, "password123");

    mockMvc
        .perform(
            post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"%s","password":"wrong-password"}
                    """.formatted(email)))
        .andExpect(status().isUnauthorized());

    mockMvc
        .perform(
            post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"%s","password":"password123"}
                    """.formatted(email)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.purpose").value("LOGIN"));

    String loginCode = mailSender().latestCodeFor(email);

    mockMvc
        .perform(
            post("/api/v1/auth/otp/verify")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"%s","code":"%s","purpose":"LOGIN"}
                    """.formatted(email, loginCode)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.tokens.accessToken").isNotEmpty());
  }

  @Test
  void passwordResetFlowChangesPasswordAndDoesNotSignIn() throws Exception {
    String email = uniqueEmail();
    registerAndActivate(email, "old-password1");

    mockMvc
        .perform(
            post("/api/v1/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"%s"}
                    """.formatted(email)))
        .andExpect(status().isOk());

    String resetCode = mailSender().latestCodeFor(email);

    MvcResult verifyResult =
        mockMvc
            .perform(
                post("/api/v1/auth/otp/verify")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"email":"%s","code":"%s","purpose":"RESET"}
                        """.formatted(email, resetCode)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.resetToken").isNotEmpty())
            .andExpect(jsonPath("$.data.tokens").doesNotExist())
            .andReturn();

    JsonNode verifyJson = objectMapper.readTree(verifyResult.getResponse().getContentAsString());
    String resetToken = verifyJson.at("/data/resetToken").asText();

    mockMvc
        .perform(
            post("/api/v1/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"resetToken":"%s","newPassword":"new-password1"}
                    """.formatted(resetToken)))
        .andExpect(status().isOk());

    mockMvc
        .perform(
            post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"%s","password":"old-password1"}
                    """.formatted(email)))
        .andExpect(status().isUnauthorized());

    mockMvc
        .perform(
            post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"%s","password":"new-password1"}
                    """.formatted(email)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.purpose").value("LOGIN"));
  }

  @Test
  void cannotSelfAssignAdminRole() throws Exception {
    String email = uniqueEmail();
    registerAndActivate(email, "password123");

    mockMvc
        .perform(
            post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"%s","password":"password123"}
                    """.formatted(email)))
        .andExpect(status().isOk());
    String code = mailSender().latestCodeFor(email);
    MvcResult verifyResult =
        mockMvc
            .perform(
                post("/api/v1/auth/otp/verify")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"email":"%s","code":"%s","purpose":"LOGIN"}
                        """.formatted(email, code)))
            .andExpect(status().isOk())
            .andReturn();
    String accessToken =
        objectMapper.readTree(verifyResult.getResponse().getContentAsString()).at("/data/tokens/accessToken").asText();

    mockMvc
        .perform(
            patch("/api/v1/users/me/role")
                .header("Authorization", "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"role":"ADMIN"}
                    """))
        .andExpect(status().isBadRequest());
  }

  private void registerAndActivate(String email, String password) throws Exception {
    mockMvc
        .perform(
            post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"fullName":"Test Farmer","email":"%s","password":"%s"}
                    """
                        .formatted(email, password)))
        .andExpect(status().isOk());

    String code = mailSender().latestCodeFor(email);

    mockMvc
        .perform(
            post("/api/v1/auth/otp/verify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"email":"%s","code":"%s","purpose":"REGISTER"}
                    """
                        .formatted(email, code)))
        .andExpect(status().isOk());
  }

  private CapturingMailSender mailSender() {
    return (CapturingMailSender) javaMailSender;
  }

  private String uniqueEmail() {
    return "test-" + UUID.randomUUID() + "@example.com";
  }
}
