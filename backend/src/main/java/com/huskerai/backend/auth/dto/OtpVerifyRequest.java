package com.huskerai.backend.auth.dto;

import com.huskerai.backend.auth.OtpPurpose;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record OtpVerifyRequest(
    @NotBlank @Email String email,
    @NotBlank @Pattern(regexp = "\\d{4}", message = "must be a 4-digit code") String code,
    @NotNull OtpPurpose purpose) {}
