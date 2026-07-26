package com.huskerai.backend.auth.dto;

import com.huskerai.backend.auth.OtpPurpose;

/** Returned by register/login: an OTP has been sent, no token issued yet. */
public record OtpChallengeResponse(String message, String email, OtpPurpose purpose) {}
