package com.huskerai.backend.auth;

import com.huskerai.backend.common.exception.UnauthorizedException;
import com.huskerai.backend.user.User;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Opaque (non-JWT) refresh tokens: the raw token is returned to the client once and never stored;
 * only its SHA-256 hash is persisted. High-entropy (256-bit) random tokens make an unsalted fast
 * hash safe here - unlike passwords/OTPs, there's no risk of dictionary attack, and a fast hash is
 * needed since lookup happens on every refresh call.
 */
@Service
@RequiredArgsConstructor
public class RefreshTokenService {

  private final RefreshTokenRepository refreshTokenRepository;
  private final JwtProperties jwtProperties;
  private final SecureRandom secureRandom = new SecureRandom();

  @Transactional
  public String issue(User user) {
    String rawToken = generateOpaqueToken();
    RefreshToken entity = new RefreshToken();
    entity.setUser(user);
    entity.setTokenHash(hash(rawToken));
    entity.setExpiresAt(Instant.now().plus(jwtProperties.refreshTokenTtlDays(), ChronoUnit.DAYS));
    entity.setRevoked(false);
    refreshTokenRepository.save(entity);
    return rawToken;
  }

  /** Looks up a raw refresh token and verifies it is currently valid (not revoked/expired). */
  public RefreshToken requireValid(String rawToken) {
    RefreshToken token =
        refreshTokenRepository
            .findByTokenHash(hash(rawToken))
            .orElseThrow(() -> new UnauthorizedException("Invalid refresh token"));
    if (token.isRevoked() || token.getExpiresAt().isBefore(Instant.now())) {
      throw new UnauthorizedException("Invalid refresh token");
    }
    return token;
  }

  @Transactional
  public void revoke(RefreshToken token) {
    token.setRevoked(true);
    refreshTokenRepository.save(token);
  }

  @Transactional
  public void revokeAllForUser(UUID userId) {
    refreshTokenRepository.revokeAllForUser(userId);
  }

  private String generateOpaqueToken() {
    byte[] bytes = new byte[32];
    secureRandom.nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  private String hash(String rawToken) {
    try {
      MessageDigest digest = MessageDigest.getInstance("SHA-256");
      byte[] hashed = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(hashed);
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("SHA-256 unavailable", e);
    }
  }
}
