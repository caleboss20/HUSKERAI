package com.huskerai.backend.user.dto;

import com.huskerai.backend.user.User;
import com.huskerai.backend.user.UserRole;
import com.huskerai.backend.user.UserStatus;
import java.util.UUID;

public record UserSummaryResponse(
    UUID id, String fullName, String email, UserRole role, String region, UserStatus status) {

  public static UserSummaryResponse from(User user) {
    return new UserSummaryResponse(
        user.getId(),
        user.getFullName(),
        user.getEmail(),
        user.getRole(),
        user.getRegion(),
        user.getStatus());
  }
}
