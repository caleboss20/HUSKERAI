package com.huskerai.backend.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Role/region are deliberately absent - collected later via WhoAreYouScreen/CompleteProfileScreen. */
public record RegisterRequest(
    @NotBlank @Size(min = 2, max = 150) String fullName,
    @NotBlank @Email @Size(max = 255) String email,
    @NotBlank @Size(min = 8, max = 100) String password) {}
