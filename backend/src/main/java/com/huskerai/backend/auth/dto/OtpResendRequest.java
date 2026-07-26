package com.huskerai.backend.auth.dto;

import com.huskerai.backend.auth.OtpPurpose;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record OtpResendRequest(
    @NotBlank @Email String email, @NotNull OtpPurpose purpose) {}
