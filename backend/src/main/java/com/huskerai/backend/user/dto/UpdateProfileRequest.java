package com.huskerai.backend.user.dto;

import jakarta.validation.constraints.Size;

/** Only fullName - region/etc. live on the richer {@link com.huskerai.backend.user.UserProfile}. */
public record UpdateProfileRequest(@Size(min = 2, max = 150) String fullName) {}
