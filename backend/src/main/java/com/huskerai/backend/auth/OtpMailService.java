package com.huskerai.backend.auth;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Delivers OTP codes by email - or, when {@code app.mail.dev-log-otp=true} (the default until
 * real SMTP infra is configured), just logs them so the full auth flow is testable/demoable
 * without any mail server running.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class OtpMailService {

  private final JavaMailSender mailSender;
  private final MailProperties mailProperties;
  private final OtpProperties otpProperties;

  public void sendOtp(String toEmail, String code, OtpPurpose purpose) {
    if (mailProperties.devLogOtp()) {
      log.info("[DEV OTP] {} code for {}: {}", purpose, toEmail, code);
      return;
    }

    SimpleMailMessage message = new SimpleMailMessage();
    message.setFrom(mailProperties.from());
    message.setTo(toEmail);
    message.setSubject("Your Husker AI verification code");
    message.setText(
        "Your verification code is: %s\nIt expires in %d minutes."
            .formatted(code, otpProperties.ttlMinutes()));
    mailSender.send(message);
  }
}
