package com.huskerai.backend.auth.support;

import jakarta.mail.internet.MimeMessage;
import java.io.InputStream;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessagePreparator;

/**
 * In-memory {@link JavaMailSender} test double. Only {@code send(SimpleMailMessage)} is exercised
 * by {@code OtpMailService} - the MIME-message methods are unused by this app and just fail loudly
 * if something starts calling them.
 */
public class CapturingMailSender implements JavaMailSender {

  public final List<SimpleMailMessage> sent = new CopyOnWriteArrayList<>();

  @Override
  public void send(SimpleMailMessage simpleMessage) throws MailException {
    sent.add(simpleMessage);
  }

  @Override
  public void send(SimpleMailMessage... simpleMessages) throws MailException {
    sent.addAll(List.of(simpleMessages));
  }

  @Override
  public MimeMessage createMimeMessage() {
    throw new UnsupportedOperationException("not used by OtpMailService");
  }

  @Override
  public MimeMessage createMimeMessage(InputStream contentStream) {
    throw new UnsupportedOperationException("not used by OtpMailService");
  }

  @Override
  public void send(MimeMessage mimeMessage) throws MailException {
    throw new UnsupportedOperationException("not used by OtpMailService");
  }

  @Override
  public void send(MimeMessage... mimeMessages) throws MailException {
    throw new UnsupportedOperationException("not used by OtpMailService");
  }

  @Override
  public void send(MimeMessagePreparator mimeMessagePreparator) throws MailException {
    throw new UnsupportedOperationException("not used by OtpMailService");
  }

  @Override
  public void send(MimeMessagePreparator... mimeMessagePreparators) throws MailException {
    throw new UnsupportedOperationException("not used by OtpMailService");
  }

  public String latestCodeFor(String toEmail) {
    for (int i = sent.size() - 1; i >= 0; i--) {
      SimpleMailMessage message = sent.get(i);
      if (message.getTo() != null && List.of(message.getTo()).contains(toEmail)) {
        java.util.regex.Matcher matcher =
            java.util.regex.Pattern.compile("code is: (\\d{4})").matcher(message.getText());
        if (matcher.find()) {
          return matcher.group(1);
        }
      }
    }
    throw new IllegalStateException("No OTP email captured for " + toEmail);
  }
}
