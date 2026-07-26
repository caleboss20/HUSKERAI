package com.huskerai.backend.auth.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.mail.javamail.JavaMailSender;

@TestConfiguration(proxyBeanMethods = false)
public class TestMailConfig {

  @Bean
  @Primary
  public JavaMailSender javaMailSender() {
    return new CapturingMailSender();
  }
}
