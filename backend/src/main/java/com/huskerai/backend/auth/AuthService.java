package com.huskerai.backend.auth;

import com.huskerai.backend.auth.dto.AuthTokensResponse;
import com.huskerai.backend.auth.dto.ForgotPasswordRequest;
import com.huskerai.backend.auth.dto.LoginRequest;
import com.huskerai.backend.auth.dto.LogoutRequest;
import com.huskerai.backend.auth.dto.OtpChallengeResponse;
import com.huskerai.backend.auth.dto.OtpResendRequest;
import com.huskerai.backend.auth.dto.OtpVerifyRequest;
import com.huskerai.backend.auth.dto.OtpVerifyResult;
import com.huskerai.backend.auth.dto.RefreshRequest;
import com.huskerai.backend.auth.dto.RegisterRequest;
import com.huskerai.backend.auth.dto.ResetPasswordRequest;
import com.huskerai.backend.common.exception.BadRequestException;
import com.huskerai.backend.common.exception.ConflictException;
import com.huskerai.backend.common.exception.ForbiddenException;
import com.huskerai.backend.common.exception.UnauthorizedException;
import com.huskerai.backend.user.User;
import com.huskerai.backend.user.UserProfile;
import com.huskerai.backend.user.UserProfileRepository;
import com.huskerai.backend.user.UserRepository;
import com.huskerai.backend.user.UserStatus;
import com.huskerai.backend.user.dto.UserSummaryResponse;
import java.time.Duration;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

  private static final Duration RESET_TOKEN_TTL = Duration.ofMinutes(15);

  private final UserRepository userRepository;
  private final UserProfileRepository userProfileRepository;
  private final PasswordEncoder passwordEncoder;
  private final OtpService otpService;
  private final JwtService jwtService;
  private final RefreshTokenService refreshTokenService;

  @Transactional
  public OtpChallengeResponse register(RegisterRequest request) {
    String email = normalizeEmail(request.email());
    User user = userRepository.findByEmail(email).orElse(null);
    if (user != null && user.getStatus() != UserStatus.PENDING_VERIFICATION) {
      throw new ConflictException("An account with this email already exists");
    }

    if (user == null) {
      user = new User();
      user.setEmail(email);
    }
    user.setFullName(request.fullName().trim());
    user.setPasswordHash(passwordEncoder.encode(request.password()));
    // role stays null - collected later via PATCH /users/me/role (WhoAreYouScreen)
    user.setStatus(UserStatus.PENDING_VERIFICATION);
    user.setEmailVerified(false);
    user = userRepository.save(user);

    otpService.issue(user, OtpPurpose.REGISTER);
    return new OtpChallengeResponse(
        "Verification code sent to your email", user.getEmail(), OtpPurpose.REGISTER);
  }

  /**
   * No OTP step here (unlike register/reset) - it was a code round-trip on every single login
   * with no real security payoff (an attacker who has the password can typically also reach the
   * same inbox), just friction. OTP stays for register (proves email ownership) and reset (proves
   * identity before a password change), where it's actually load-bearing.
   */
  @Transactional
  public AuthTokensResponse login(LoginRequest request) {
    User user =
        userRepository
            .findByEmail(normalizeEmail(request.email()))
            .orElseThrow(() -> new UnauthorizedException("Invalid email or password"));

    if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
      throw new UnauthorizedException("Invalid email or password");
    }
    if (user.getStatus() == UserStatus.SUSPENDED) {
      throw new ForbiddenException("This account has been suspended");
    }
    if (user.getStatus() == UserStatus.PENDING_VERIFICATION) {
      throw new ForbiddenException("Please verify your email before logging in");
    }

    return issueTokens(user);
  }

  @Transactional
  public OtpVerifyResult verifyOtp(OtpVerifyRequest request) {
    User user = requireUserByEmail(request.email(), "Invalid or expired code");
    otpService.verify(user, request.purpose(), request.code());

    if (request.purpose() == OtpPurpose.RESET) {
      String resetToken = jwtService.generatePasswordResetToken(user, RESET_TOKEN_TTL);
      return new OtpVerifyResult(null, resetToken);
    }

    if (request.purpose() == OtpPurpose.REGISTER) {
      user.setStatus(UserStatus.ACTIVE);
      user.setEmailVerified(true);
      user = userRepository.save(user);
    }

    return new OtpVerifyResult(issueTokens(user), null);
  }

  @Transactional
  public void resendOtp(OtpResendRequest request) {
    User user = requireUserByEmail(request.email(), "Unable to resend code");
    otpService.issue(user, request.purpose());
  }

  @Transactional
  public AuthTokensResponse refresh(RefreshRequest request) {
    RefreshToken token = refreshTokenService.requireValid(request.refreshToken());
    refreshTokenService.revoke(token);
    return issueTokens(token.getUser());
  }

  @Transactional
  public void logout(AuthenticatedUser principal, LogoutRequest request) {
    RefreshToken token = refreshTokenService.requireValid(request.refreshToken());
    if (!token.getUser().getId().equals(principal.id())) {
      throw new ForbiddenException("Token does not belong to the current user");
    }
    refreshTokenService.revoke(token);
  }

  @Transactional
  public void forgotPassword(ForgotPasswordRequest request) {
    // Always behaves identically whether or not the email exists, to avoid leaking which emails
    // are registered.
    userRepository
        .findByEmail(normalizeEmail(request.email()))
        .filter(user -> user.getStatus() != UserStatus.SUSPENDED)
        .ifPresent(user -> otpService.issue(user, OtpPurpose.RESET));
  }

  @Transactional
  public void resetPassword(ResetPasswordRequest request) {
    UUID userId = jwtService.parsePasswordResetToken(request.resetToken());
    User user =
        userRepository
            .findById(userId)
            .orElseThrow(() -> new UnauthorizedException("Invalid or expired reset token"));
    user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
    userRepository.save(user);
    refreshTokenService.revokeAllForUser(user.getId());
  }

  private AuthTokensResponse issueTokens(User user) {
    String accessToken = jwtService.generateAccessToken(user);
    String refreshToken = refreshTokenService.issue(user);
    UserProfile profile = userProfileRepository.findByUser_Id(user.getId()).orElse(null);
    return new AuthTokensResponse(
        accessToken,
        refreshToken,
        "Bearer",
        jwtService.getAccessTokenTtlSeconds(),
        UserSummaryResponse.from(user, profile));
  }

  private User requireUserByEmail(String email, String errorMessage) {
    return userRepository
        .findByEmail(normalizeEmail(email))
        .orElseThrow(() -> new BadRequestException(errorMessage));
  }

  private String normalizeEmail(String email) {
    return email.trim().toLowerCase();
  }
}
