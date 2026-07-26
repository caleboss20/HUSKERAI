package com.huskerai.backend.auth.dto;

/**
 * Result of POST /auth/otp/verify. Exactly one field is populated: {@code tokens} for
 * REGISTER/LOGIN purposes (the user is now signed in), {@code resetToken} for RESET purpose (the
 * user still has to call /auth/reset-password with it - verifying the code does not sign them in).
 */
public record OtpVerifyResult(AuthTokensResponse tokens, String resetToken) {}
