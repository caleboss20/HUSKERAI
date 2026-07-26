package com.huskerai.backend.user.dto;

import com.huskerai.backend.user.EndBuyerCategory;
import com.huskerai.backend.user.User;
import com.huskerai.backend.user.UserProfile;
import com.huskerai.backend.user.UserRole;
import com.huskerai.backend.user.UserStatus;
import java.util.UUID;

/**
 * Lean identity + routing-hint response - deliberately not the full rich profile (see
 * {@link UserProfileResponse} for that). {@code endBuyerCategory}/{@code profileCompleted} exist
 * here specifically so a client can decide which onboarding step to resume on *any* device
 * (WhoAreYou / EndBuyerCategory / CompleteProfile / Home) from a single call, without a second
 * round trip - this mirrors the exact routing decision the mobile app's own session bootstrap makes.
 */
public record UserSummaryResponse(
    UUID id,
    String fullName,
    String email,
    UserRole role,
    UserStatus status,
    EndBuyerCategory endBuyerCategory,
    boolean profileCompleted) {

  public static UserSummaryResponse from(User user, UserProfile profile) {
    return new UserSummaryResponse(
        user.getId(),
        user.getFullName(),
        user.getEmail(),
        user.getRole(),
        user.getStatus(),
        profile != null ? profile.getEndBuyerCategory() : null,
        profile != null && profile.isCompleted());
  }
}
