package com.huskerai.backend.auth;

import com.huskerai.backend.common.exception.BadRequestException;
import com.huskerai.backend.common.exception.ConflictException;
import com.huskerai.backend.user.User;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OtpService {

  private final OtpCodeRepository otpCodeRepository;
  private final PasswordEncoder passwordEncoder;
  private final OtpMailService otpMailService;
  private final OtpProperties otpProperties;
  private final SecureRandom secureRandom = new SecureRandom();

  /** Generates, persists, and delivers a new OTP - enforcing a resend cooldown per user+purpose. */
  @Transactional
  public void issue(User user, OtpPurpose purpose) {
    otpCodeRepository
        .findTopByUser_IdAndPurposeOrderByCreatedAtDesc(user.getId(), purpose)
        .filter(
            last ->
                last.getCreatedAt()
                    .isAfter(Instant.now().minusSeconds(otpProperties.resendCooldownSeconds())))
        .ifPresent(
            last -> {
              throw new ConflictException(
                  "Please wait before requesting another code");
            });

    String code = generateCode();

    OtpCode otp = new OtpCode();
    otp.setUser(user);
    otp.setPurpose(purpose);
    otp.setCodeHash(passwordEncoder.encode(code));
    otp.setExpiresAt(Instant.now().plus(otpProperties.ttlMinutes(), ChronoUnit.MINUTES));
    otp.setAttempts(0);
    otp.setConsumed(false);
    otpCodeRepository.save(otp);

    otpMailService.sendOtp(user.getEmail(), code, purpose);
  }

  /**
   * Verifies a code against the most recent unconsumed OTP for this user+purpose. Throws {@link
   * BadRequestException} with a deliberately generic message on any failure (wrong code, expired,
   * too many attempts, none issued) to avoid leaking which case applies.
   */
  @Transactional
  public void verify(User user, OtpPurpose purpose, String code) {
    OtpCode otp =
        otpCodeRepository
            .findTopByUser_IdAndPurposeAndConsumedFalseOrderByCreatedAtDesc(user.getId(), purpose)
            .orElseThrow(() -> new BadRequestException("Invalid or expired code"));

    if (otp.getExpiresAt().isBefore(Instant.now()) || otp.getAttempts() >= otpProperties.maxAttempts()) {
      throw new BadRequestException("Invalid or expired code");
    }

    if (!passwordEncoder.matches(code, otp.getCodeHash())) {
      otp.setAttempts(otp.getAttempts() + 1);
      otpCodeRepository.save(otp);
      throw new BadRequestException("Invalid or expired code");
    }

    otp.setConsumed(true);
    otpCodeRepository.save(otp);
  }

  private String generateCode() {
    int max = (int) Math.pow(10, otpProperties.length());
    int value = secureRandom.nextInt(max);
    return String.format("%0" + otpProperties.length() + "d", value);
  }
}
