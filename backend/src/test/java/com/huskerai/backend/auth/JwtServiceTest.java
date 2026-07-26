package com.huskerai.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.huskerai.backend.user.User;
import com.huskerai.backend.user.UserRole;
import com.huskerai.backend.user.UserStatus;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.security.SignatureException;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

  private JwtService jwtService;
  private User user;

  @BeforeEach
  void setUp() {
    JwtProperties properties =
        new JwtProperties(
            "test-only-secret-key-that-is-long-enough-for-hmac-sha256-signing", 15, 30, "husker-ai-test");
    jwtService = new JwtService(properties);

    user = new User();
    user.setId(UUID.randomUUID());
    user.setEmail("farmer@example.com");
    user.setFullName("Ama Owusu");
    user.setRole(UserRole.FARMER);
    user.setStatus(UserStatus.ACTIVE);
  }

  @Test
  void generatesAndParsesAccessTokenRoundTrip() {
    String token = jwtService.generateAccessToken(user);

    AuthenticatedUser principal = jwtService.parseAccessToken(token);

    assertThat(principal.id()).isEqualTo(user.getId());
    assertThat(principal.email()).isEqualTo(user.getEmail());
    assertThat(principal.role()).isEqualTo(UserRole.FARMER);
  }

  @Test
  void rejectsTokenSignedWithADifferentSecret() {
    JwtProperties otherProperties =
        new JwtProperties(
            "a-completely-different-secret-key-also-long-enough-for-hmac-sha256", 15, 30, "husker-ai-test");
    JwtService otherService = new JwtService(otherProperties);
    String token = otherService.generateAccessToken(user);

    assertThatThrownBy(() -> jwtService.parseAccessToken(token))
        .isInstanceOf(SignatureException.class);
  }

  @Test
  void rejectsExpiredAccessToken() {
    JwtProperties expiredTtlProperties =
        new JwtProperties(
            "test-only-secret-key-that-is-long-enough-for-hmac-sha256-signing", -1, 30, "husker-ai-test");
    JwtService expiredService = new JwtService(expiredTtlProperties);
    String token = expiredService.generateAccessToken(user);

    assertThatThrownBy(() -> jwtService.parseAccessToken(token))
        .isInstanceOf(ExpiredJwtException.class);
  }

  @Test
  void passwordResetTokenRoundTripsAndCarriesPurpose() {
    String resetToken = jwtService.generatePasswordResetToken(user, Duration.ofMinutes(15));

    UUID userId = jwtService.parsePasswordResetToken(resetToken);

    assertThat(userId).isEqualTo(user.getId());
  }

  @Test
  void anAccessTokenIsNotAcceptedAsAPasswordResetToken() {
    String accessToken = jwtService.generateAccessToken(user);

    assertThatThrownBy(() -> jwtService.parsePasswordResetToken(accessToken))
        .isInstanceOf(com.huskerai.backend.common.exception.UnauthorizedException.class);
  }
}
