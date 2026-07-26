package com.huskerai.backend.auth.dto;

import com.huskerai.backend.user.dto.UserSummaryResponse;

public record AuthTokensResponse(
    String accessToken,
    String refreshToken,
    String tokenType,
    long expiresInSeconds,
    UserSummaryResponse user) {}
