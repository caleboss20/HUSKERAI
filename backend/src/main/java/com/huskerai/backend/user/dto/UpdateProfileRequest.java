package com.huskerai.backend.user.dto;

import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
    @Size(min = 2, max = 150) String fullName, @Size(max = 100) String region) {}
