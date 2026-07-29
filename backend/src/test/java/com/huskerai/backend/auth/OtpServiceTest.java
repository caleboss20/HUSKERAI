package com.huskerai.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.huskerai.backend.common.exception.BadRequestException;
import com.huskerai.backend.common.exception.ConflictException;
import com.huskerai.backend.user.User;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class OtpServiceTest {

  private OtpCodeRepository otpCodeRepository;
  private OtpMailService otpMailService;
  private PasswordEncoder passwordEncoder;
  private OtpService otpService;
  private User user;

  @BeforeEach
  void setUp() {
    otpCodeRepository = mock(OtpCodeRepository.class);
    otpMailService = mock(OtpMailService.class);
    passwordEncoder = new BCryptPasswordEncoder();
    OtpProperties properties = new OtpProperties(10, 5, 60, 4);
    otpService = new OtpService(otpCodeRepository, passwordEncoder, otpMailService, properties);

    user = new User();
    user.setId(UUID.randomUUID());
    user.setEmail("farmer@example.com");
  }

  @Test
  void issueSavesHashedCodeAndSendsMatchingRawCodeByMail() {
    when(otpCodeRepository.findTopByUser_IdAndPurposeOrderByCreatedAtDesc(
            user.getId(), OtpPurpose.REGISTER))
        .thenReturn(Optional.empty());
    when(otpCodeRepository.save(any(OtpCode.class))).thenAnswer(inv -> inv.getArgument(0));

    otpService.issue(user, OtpPurpose.REGISTER);

    ArgumentCaptor<OtpCode> savedCaptor = ArgumentCaptor.forClass(OtpCode.class);
    verify(otpCodeRepository).save(savedCaptor.capture());
    OtpCode saved = savedCaptor.getValue();

    ArgumentCaptor<String> codeCaptor = ArgumentCaptor.forClass(String.class);
    verify(otpMailService)
        .sendOtp(eq(user.getEmail()), codeCaptor.capture(), eq(OtpPurpose.REGISTER));
    String rawCode = codeCaptor.getValue();

    assertThat(rawCode).matches("\\d{4}");
    assertThat(passwordEncoder.matches(rawCode, saved.getCodeHash())).isTrue();
    assertThat(saved.isConsumed()).isFalse();
    assertThat(saved.getAttempts()).isZero();
  }

  @Test
  void issueRejectsWhenCalledAgainWithinCooldown() {
    OtpCode recent = new OtpCode();
    recent.setCreatedAt(Instant.now());
    when(otpCodeRepository.findTopByUser_IdAndPurposeOrderByCreatedAtDesc(
            user.getId(), OtpPurpose.RESET))
        .thenReturn(Optional.of(recent));

    assertThatThrownBy(() -> otpService.issue(user, OtpPurpose.RESET))
        .isInstanceOf(ConflictException.class);

    verify(otpMailService, never()).sendOtp(any(), any(), any());
  }

  @Test
  void verifySucceedsWithCorrectCodeAndMarksConsumed() {
    String rawCode = "1234";
    OtpCode otp = new OtpCode();
    otp.setCodeHash(passwordEncoder.encode(rawCode));
    otp.setExpiresAt(Instant.now().plusSeconds(60));
    otp.setAttempts(0);
    otp.setConsumed(false);
    when(otpCodeRepository.findTopByUser_IdAndPurposeAndConsumedFalseOrderByCreatedAtDesc(
            user.getId(), OtpPurpose.REGISTER))
        .thenReturn(Optional.of(otp));

    otpService.verify(user, OtpPurpose.REGISTER, rawCode);

    assertThat(otp.isConsumed()).isTrue();
    verify(otpCodeRepository).save(otp);
  }

  @Test
  void verifyFailsWithWrongCodeAndIncrementsAttempts() {
    OtpCode otp = new OtpCode();
    otp.setCodeHash(passwordEncoder.encode("1234"));
    otp.setExpiresAt(Instant.now().plusSeconds(60));
    otp.setAttempts(0);
    when(otpCodeRepository.findTopByUser_IdAndPurposeAndConsumedFalseOrderByCreatedAtDesc(
            user.getId(), OtpPurpose.REGISTER))
        .thenReturn(Optional.of(otp));

    assertThatThrownBy(() -> otpService.verify(user, OtpPurpose.REGISTER, "0000"))
        .isInstanceOf(BadRequestException.class);

    assertThat(otp.getAttempts()).isEqualTo(1);
    assertThat(otp.isConsumed()).isFalse();
  }

  @Test
  void verifyFailsWhenExpired() {
    OtpCode otp = new OtpCode();
    otp.setCodeHash(passwordEncoder.encode("1234"));
    otp.setExpiresAt(Instant.now().minusSeconds(1));
    otp.setAttempts(0);
    when(otpCodeRepository.findTopByUser_IdAndPurposeAndConsumedFalseOrderByCreatedAtDesc(
            user.getId(), OtpPurpose.RESET))
        .thenReturn(Optional.of(otp));

    assertThatThrownBy(() -> otpService.verify(user, OtpPurpose.RESET, "1234"))
        .isInstanceOf(BadRequestException.class);
  }

  @Test
  void verifyFailsWhenNoOtpIssued() {
    when(otpCodeRepository.findTopByUser_IdAndPurposeAndConsumedFalseOrderByCreatedAtDesc(
            user.getId(), OtpPurpose.RESET))
        .thenReturn(Optional.empty());

    assertThatThrownBy(() -> otpService.verify(user, OtpPurpose.RESET, "1234"))
        .isInstanceOf(BadRequestException.class);
  }

  @Test
  void verifyFailsAfterMaxAttemptsReached() {
    OtpCode otp = new OtpCode();
    otp.setCodeHash(passwordEncoder.encode("1234"));
    otp.setExpiresAt(Instant.now().plusSeconds(60));
    otp.setAttempts(5); // == maxAttempts configured in setUp()
    when(otpCodeRepository.findTopByUser_IdAndPurposeAndConsumedFalseOrderByCreatedAtDesc(
            user.getId(), OtpPurpose.REGISTER))
        .thenReturn(Optional.of(otp));

    assertThatThrownBy(() -> otpService.verify(user, OtpPurpose.REGISTER, "1234"))
        .isInstanceOf(BadRequestException.class);
  }
}
