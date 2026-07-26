package com.huskerai.backend.auth;

import com.huskerai.backend.common.exception.UnauthorizedException;
import com.huskerai.backend.user.User;
import com.huskerai.backend.user.UserRole;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

  private static final String CLAIM_EMAIL = "email";
  private static final String CLAIM_ROLE = "role";
  private static final String CLAIM_PURPOSE = "purpose";
  private static final String PURPOSE_PASSWORD_RESET = "password_reset";

  private final SecretKey key;
  private final JwtProperties properties;

  public JwtService(JwtProperties properties) {
    this.properties = properties;
    this.key = Keys.hmacShaKeyFor(properties.secret().getBytes(StandardCharsets.UTF_8));
  }

  public String generateAccessToken(User user) {
    Instant now = Instant.now();
    // role is null until WhoAreYouScreen completes - the claim is simply omitted in that case,
    // and the auth filter/AuthenticatedUser treat "no role claim" as "authenticated, no role yet".
    var builder =
        Jwts.builder()
            .issuer(properties.issuer())
            .subject(user.getId().toString())
            .claim(CLAIM_EMAIL, user.getEmail());
    if (user.getRole() != null) {
      builder.claim(CLAIM_ROLE, user.getRole().name());
    }
    return builder
        .issuedAt(Date.from(now))
        .expiration(Date.from(now.plus(properties.accessTokenTtlMinutes(), ChronoUnit.MINUTES)))
        .signWith(key)
        .compact();
  }

  /** Short-lived, single-purpose token issued after a RESET-purpose OTP is verified. */
  public String generatePasswordResetToken(User user, Duration ttl) {
    Instant now = Instant.now();
    return Jwts.builder()
        .issuer(properties.issuer())
        .subject(user.getId().toString())
        .claim(CLAIM_PURPOSE, PURPOSE_PASSWORD_RESET)
        .issuedAt(Date.from(now))
        .expiration(Date.from(now.plus(ttl)))
        .signWith(key)
        .compact();
  }

  public long getAccessTokenTtlSeconds() {
    return properties.accessTokenTtlMinutes() * 60;
  }

  /**
   * Parses and verifies an access token. Throws {@link JwtException} /
   * {@link IllegalArgumentException} on any failure - callers on the request path (the auth
   * filter) are expected to catch broadly and simply leave the request unauthenticated.
   */
  public AuthenticatedUser parseAccessToken(String token) {
    Claims claims = parseClaims(token);
    UUID userId = UUID.fromString(claims.getSubject());
    String email = claims.get(CLAIM_EMAIL, String.class);
    String roleClaim = claims.get(CLAIM_ROLE, String.class);
    UserRole role = roleClaim != null ? UserRole.valueOf(roleClaim) : null;
    return new AuthenticatedUser(userId, email, role);
  }

  /** Parses and verifies a password-reset token, returning the target user's id. */
  public UUID parsePasswordResetToken(String token) {
    Claims claims;
    try {
      claims = parseClaims(token);
    } catch (JwtException | IllegalArgumentException ex) {
      throw new UnauthorizedException("Invalid or expired reset token");
    }
    if (!PURPOSE_PASSWORD_RESET.equals(claims.get(CLAIM_PURPOSE, String.class))) {
      throw new UnauthorizedException("Invalid or expired reset token");
    }
    return UUID.fromString(claims.getSubject());
  }

  private Claims parseClaims(String token) {
    Jws<Claims> jws = Jwts.parser().verifyWith(key).build().parseSignedClaims(token);
    return jws.getPayload();
  }
}
