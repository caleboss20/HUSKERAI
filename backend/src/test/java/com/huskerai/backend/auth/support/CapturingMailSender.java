package com.huskerai.backend.auth.support;

import jakarta.mail.Address;
import jakarta.mail.MessagingException;
import jakarta.mail.Multipart;
import jakarta.mail.Session;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Properties;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessagePreparator;

/**
 * In-memory {@link JavaMailSender} test double. {@code OtpMailService} sends a real
 * multipart/alternative MIME message (plain text + HTML), not a bare {@code SimpleMailMessage} -
 * this captures the {@link MimeMessage}s so integration tests can pull the OTP code back out.
 */
public class CapturingMailSender implements JavaMailSender {

  private static final Session SESSION = Session.getInstance(new Properties());
  private static final Pattern CODE_PATTERN = Pattern.compile("verification code: (\\d{4})");

  public final List<MimeMessage> sent = new CopyOnWriteArrayList<>();

  @Override
  public MimeMessage createMimeMessage() {
    return new MimeMessage(SESSION);
  }

  @Override
  public MimeMessage createMimeMessage(InputStream contentStream) {
    try {
      return new MimeMessage(SESSION, contentStream);
    } catch (MessagingException e) {
      throw new IllegalStateException(e);
    }
  }

  @Override
  public void send(MimeMessage mimeMessage) throws MailException {
    sent.add(mimeMessage);
  }

  @Override
  public void send(MimeMessage... mimeMessages) throws MailException {
    sent.addAll(List.of(mimeMessages));
  }

  @Override
  public void send(MimeMessagePreparator mimeMessagePreparator) throws MailException {
    throw new UnsupportedOperationException("not used by OtpMailService");
  }

  @Override
  public void send(MimeMessagePreparator... mimeMessagePreparators) throws MailException {
    throw new UnsupportedOperationException("not used by OtpMailService");
  }

  @Override
  public void send(SimpleMailMessage simpleMessage) throws MailException {
    throw new UnsupportedOperationException("not used by OtpMailService");
  }

  @Override
  public void send(SimpleMailMessage... simpleMessages) throws MailException {
    throw new UnsupportedOperationException("not used by OtpMailService");
  }

  public String latestCodeFor(String toEmail) {
    for (int i = sent.size() - 1; i >= 0; i--) {
      MimeMessage message = sent.get(i);
      if (!recipientsInclude(message, toEmail)) continue;
      String text = plainTextContent(message);
      if (text == null) continue;
      Matcher matcher = CODE_PATTERN.matcher(text);
      if (matcher.find()) {
        return matcher.group(1);
      }
    }
    throw new IllegalStateException("No OTP email captured for " + toEmail);
  }

  private boolean recipientsInclude(MimeMessage message, String toEmail) {
    try {
      Address[] recipients = message.getAllRecipients();
      if (recipients == null) return false;
      for (Address address : recipients) {
        if (address instanceof InternetAddress internetAddress
            && toEmail.equalsIgnoreCase(internetAddress.getAddress())) {
          return true;
        }
      }
      return false;
    } catch (MessagingException e) {
      return false;
    }
  }

  /**
   * {@code MimeMessageHelper(message, true, ...)} nests a multipart/alternative (plain-text part
   * first, per {@code setText(plain, html)}) inside an outer multipart/mixed - so this has to
   * recurse, not just look one level deep.
   */
  private String plainTextContent(MimeMessage message) {
    try {
      return findPlainText(message.getContent());
    } catch (MessagingException | IOException e) {
      return null;
    }
  }

  private String findPlainText(Object content) throws MessagingException, IOException {
    if (content instanceof String text) {
      return text;
    }
    if (content instanceof Multipart multipart) {
      for (int i = 0; i < multipart.getCount(); i++) {
        String found = findPlainText(multipart.getBodyPart(i).getContent());
        if (found != null) {
          return found;
        }
      }
    }
    return null;
  }
}
