package com.huskerai.backend.auth;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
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

    long ttlMinutes = otpProperties.ttlMinutes();
    try {
      MimeMessage message = mailSender.createMimeMessage();
      MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
      helper.setFrom(mailProperties.from());
      helper.setTo(toEmail);
      helper.setSubject("Your Husker AI verification code");
      helper.setText(plainTextBody(code, purpose, ttlMinutes), htmlBody(code, purpose, ttlMinutes));
      mailSender.send(message);
    } catch (MessagingException e) {
      throw new MailSendException("Failed to build OTP email", e);
    }
  }

  private String purposeLine(OtpPurpose purpose) {
    return switch (purpose) {
      case REGISTER -> "Use the code below to verify your email and finish creating your account.";
      case RESET -> "Use the code below to confirm it's you before resetting your password.";
    };
  }

  private String plainTextBody(String code, OtpPurpose purpose, long ttlMinutes) {
    return """
        Husker AI

        %s

        Your verification code: %s

        This code expires in %d minutes.

        If you didn't request this, you can safely ignore this email - your account is still secure.
        """
        .formatted(purposeLine(purpose), code, ttlMinutes);
  }

  private String htmlBody(String code, OtpPurpose purpose, long ttlMinutes) {
    return """
        <!doctype html>
        <html>
          <body style="margin:0;padding:0;background-color:#F4F7EF;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
            <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="background-color:#F4F7EF;padding:32px 16px;">
              <tr>
                <td align="center">
                  <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="max-width:440px;background-color:#FFFFFF;border:1px solid #EAF1E0;border-radius:16px;overflow:hidden;">
                    <tr>
                      <td style="padding:32px 32px 8px 32px;text-align:center;">
                        <div style="font-size:20px;font-weight:700;color:#1f3307;letter-spacing:0.3px;">Husker AI</div>
                        <div style="margin-top:4px;font-size:12px;color:#6B7A5E;text-transform:uppercase;letter-spacing:1px;">Cocoa Husk Valorisation</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:20px 32px 8px 32px;text-align:center;">
                        <p style="margin:0;font-size:14px;line-height:20px;color:#3d5c14;">%s</p>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:20px 32px;text-align:center;">
                        <div style="display:inline-block;background-color:#B7E33B;color:#14240A;font-size:32px;font-weight:800;letter-spacing:10px;padding:16px 20px;border-radius:12px;font-family:'Courier New',monospace;">%s</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:0 32px 24px 32px;text-align:center;">
                        <p style="margin:0;font-size:12px;color:#8A9A7C;">This code expires in %d minutes.</p>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:16px 32px 28px 32px;border-top:1px solid #EAF1E0;">
                        <p style="margin:0;font-size:12px;line-height:18px;color:#8A9A7C;text-align:center;">
                          If you didn't request this, you can safely ignore this email - your account is still secure.
                        </p>
                      </td>
                    </tr>
                  </table>
                  <p style="margin:16px 0 0 0;font-size:11px;color:#A3AF97;">Husker AI</p>
                </td>
              </tr>
            </table>
          </body>
        </html>
        """
        .formatted(purposeLine(purpose), code, ttlMinutes);
  }
}
