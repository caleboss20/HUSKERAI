package com.huskerai.backend.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.otp")
public record OtpProperties(
    long ttlMinutes, int maxAttempts, long resendCooldownSeconds, int length) {}
