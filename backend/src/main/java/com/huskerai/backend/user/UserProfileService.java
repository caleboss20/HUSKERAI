package com.huskerai.backend.user;

import com.huskerai.backend.auth.JwtService;
import com.huskerai.backend.auth.RefreshTokenService;
import com.huskerai.backend.auth.dto.AuthTokensResponse;
import com.huskerai.backend.common.exception.BadRequestException;
import com.huskerai.backend.common.exception.ResourceNotFoundException;
import com.huskerai.backend.storage.StorageService;
import com.huskerai.backend.user.dto.UpdateUserProfileRequest;
import com.huskerai.backend.user.dto.UserProfileResponse;
import com.huskerai.backend.user.dto.UserSummaryResponse;
import java.io.IOException;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/**
 * The rich CompleteProfileScreen data, plus role/end-buyer-category assignment - kept separate
 * from {@link UserService} (which owns the lean auth-identity concerns) since this is a distinct,
 * later onboarding step.
 */
@Service
@RequiredArgsConstructor
public class UserProfileService {

  private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

  private final UserRepository userRepository;
  private final UserProfileRepository userProfileRepository;
  private final StorageService storageService;
  private final JwtService jwtService;
  private final RefreshTokenService refreshTokenService;

  @Transactional(readOnly = true)
  public UserProfileResponse getProfile(UUID userId) {
    UserProfile profile = userProfileRepository.findByUser_Id(userId).orElse(null);
    return UserProfileResponse.from(profile, resolveImageUrl(profile));
  }

  /**
   * Returns a fresh token pair (not just the updated user) because the JWT's role claim is
   * stateless - the access token the client is still holding was minted before this change and
   * would keep failing role-gated endpoints (creating a listing, etc.) until it expired otherwise.
   */
  @Transactional
  public AuthTokensResponse updateRole(UUID userId, UserRole role) {
    if (role == UserRole.ADMIN) {
      throw new BadRequestException("Cannot self-assign the admin role");
    }
    User user = requireUser(userId);
    user.setRole(role);
    user = userRepository.save(user);
    UserProfile profile = userProfileRepository.findByUser_Id(userId).orElse(null);

    String accessToken = jwtService.generateAccessToken(user);
    String refreshToken = refreshTokenService.issue(user);
    return new AuthTokensResponse(
        accessToken,
        refreshToken,
        "Bearer",
        jwtService.getAccessTokenTtlSeconds(),
        UserSummaryResponse.from(user, profile));
  }

  @Transactional
  public UserSummaryResponse updateEndBuyerCategory(UUID userId, EndBuyerCategory category) {
    User user = requireUser(userId);
    if (user.getRole() != UserRole.END_BUYER) {
      throw new BadRequestException("Only end_buyer accounts have a buyer category");
    }
    UserProfile profile = getOrCreateProfile(user);
    profile.setEndBuyerCategory(category);
    userProfileRepository.save(profile);
    return UserSummaryResponse.from(user, profile);
  }

  @Transactional
  public UserProfileResponse updateProfile(
      UUID userId, UpdateUserProfileRequest request, MultipartFile ghanaCardImage) {
    User user = requireUser(userId);
    UserProfile profile = getOrCreateProfile(user);

    if (request.phone() != null) profile.setPhone(blankToNull(request.phone()));
    if (request.whatsapp() != null) profile.setWhatsapp(blankToNull(request.whatsapp()));
    if (request.region() != null) profile.setRegion(blankToNull(request.region()));
    if (request.town() != null) profile.setTown(blankToNull(request.town()));
    if (request.address() != null) profile.setAddress(blankToNull(request.address()));
    if (request.businessName() != null) profile.setBusinessName(blankToNull(request.businessName()));
    if (request.ghanaCardNumber() != null) profile.setGhanaCardNumber(blankToNull(request.ghanaCardNumber()));
    if (request.productFocus() != null) profile.setProductFocus(request.productFocus());
    if (request.weeklyVolumeBags() != null) profile.setWeeklyVolumeBags(request.weeklyVolumeBags());
    if (request.monthlyDemandBags() != null) profile.setMonthlyDemandBags(request.monthlyDemandBags());
    if (request.showContactOnMarket() != null) {
      profile.setShowContactOnMarket(request.showContactOnMarket());
    }

    if (ghanaCardImage != null && !ghanaCardImage.isEmpty()) {
      validateImage(ghanaCardImage);
      byte[] bytes = readBytes(ghanaCardImage);
      String key =
          storageService.upload(bytes, ghanaCardImage.getContentType(), "ghana-cards/" + userId);
      profile.setGhanaCardImageKey(key);
    }

    profile.setCompleted(true);
    profile = userProfileRepository.save(profile);
    return UserProfileResponse.from(profile, resolveImageUrl(profile));
  }

  private UserProfile getOrCreateProfile(User user) {
    return userProfileRepository
        .findByUser_Id(user.getId())
        .orElseGet(
            () -> {
              UserProfile profile = new UserProfile();
              profile.setUser(user);
              profile.setShowContactOnMarket(true);
              return profile;
            });
  }

  private String resolveImageUrl(UserProfile profile) {
    return profile != null && profile.getGhanaCardImageKey() != null
        ? storageService.getPublicUrl(profile.getGhanaCardImageKey())
        : null;
  }

  private String blankToNull(String value) {
    return value.isBlank() ? null : value.trim();
  }

  private User requireUser(UUID userId) {
    return userRepository.findById(userId).orElseThrow(() -> ResourceNotFoundException.of("User", userId));
  }

  private void validateImage(MultipartFile image) {
    if (image.getContentType() == null || !ALLOWED_IMAGE_TYPES.contains(image.getContentType())) {
      throw new BadRequestException("Ghana Card image must be JPEG, PNG, or WEBP");
    }
  }

  private byte[] readBytes(MultipartFile image) {
    try {
      return image.getBytes();
    } catch (IOException e) {
      throw new BadRequestException("Unable to read uploaded image");
    }
  }
}
