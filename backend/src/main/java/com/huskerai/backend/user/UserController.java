package com.huskerai.backend.user;

import com.huskerai.backend.auth.AuthenticatedUser;
import com.huskerai.backend.auth.dto.AuthTokensResponse;
import com.huskerai.backend.common.ApiResponse;
import com.huskerai.backend.user.dto.UpdateEndBuyerCategoryRequest;
import com.huskerai.backend.user.dto.UpdateProfileRequest;
import com.huskerai.backend.user.dto.UpdateUserProfileRequest;
import com.huskerai.backend.user.dto.UpdateUserRoleRequest;
import com.huskerai.backend.user.dto.UserProfileResponse;
import com.huskerai.backend.user.dto.UserSummaryResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Validated
public class UserController {

  private static final String GHANA_PHONE_PATTERN = "^0[25]\\d{8}$";
  private static final String GHANA_PHONE_MESSAGE = "Use a valid Ghana number (e.g. 0244123456)";
  private static final String GHANA_CARD_PATTERN = "^GHA-\\d{9}-\\d$";
  private static final String GHANA_CARD_MESSAGE = "Ghana Card format must be GHA-123456789-0";

  private final UserService userService;
  private final UserProfileService userProfileService;

  @GetMapping("/me")
  public ApiResponse<UserSummaryResponse> me(@AuthenticationPrincipal AuthenticatedUser principal) {
    return ApiResponse.ok(userService.getProfile(principal.id()));
  }

  @PatchMapping("/me")
  public ApiResponse<UserSummaryResponse> updateMe(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @Valid @RequestBody UpdateProfileRequest request) {
    return ApiResponse.ok(userService.updateProfile(principal.id(), request));
  }

  /**
   * WhoAreYouScreen (and ProfileScreen's role-edit sheet). Returns a fresh token pair, not just the
   * updated user - see {@link UserProfileService#updateRole}.
   */
  @PatchMapping("/me/role")
  public ApiResponse<AuthTokensResponse> updateRole(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @Valid @RequestBody UpdateUserRoleRequest request) {
    return ApiResponse.ok(userProfileService.updateRole(principal.id(), request.role()));
  }

  /** EndBuyerCategoryScreen (and ProfileScreen's buyer-type-edit sheet). */
  @PatchMapping("/me/end-buyer-category")
  public ApiResponse<UserSummaryResponse> updateEndBuyerCategory(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @Valid @RequestBody UpdateEndBuyerCategoryRequest request) {
    return ApiResponse.ok(
        userProfileService.updateEndBuyerCategory(principal.id(), request.category()));
  }

  @GetMapping("/me/profile")
  public ApiResponse<UserProfileResponse> getMyProfile(
      @AuthenticationPrincipal AuthenticatedUser principal) {
    return ApiResponse.ok(userProfileService.getProfile(principal.id()));
  }

  /**
   * CompleteProfileScreen (create or edit) - multipart since the Ghana Card photo is optional
   * here. Every param is optional at the HTTP level (a caller may only be updating one field), but
   * format/length is still enforced when a value IS present - the frontend already validates these
   * exact shapes (see {@code src/utils/authValidation.ts}), this is the server-side backstop for a
   * direct API call or a client bug, not a duplicate UX layer.
   */
  @PutMapping(value = "/me/profile", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public ApiResponse<UserProfileResponse> updateMyProfile(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @RequestParam(required = false) @Pattern(regexp = GHANA_PHONE_PATTERN, message = GHANA_PHONE_MESSAGE)
          String phone,
      @RequestParam(required = false) @Pattern(regexp = GHANA_PHONE_PATTERN, message = GHANA_PHONE_MESSAGE)
          String whatsapp,
      @RequestParam(required = false) @Size(max = 100) String region,
      @RequestParam(required = false) @Size(max = 100) String town,
      @RequestParam(required = false) @Size(max = 255) String address,
      @RequestParam(required = false) @Size(max = 150) String businessName,
      @RequestParam(required = false) @Pattern(regexp = GHANA_CARD_PATTERN, message = GHANA_CARD_MESSAGE)
          String ghanaCardNumber,
      @RequestParam(required = false) ProductFocus productFocus,
      @RequestParam(required = false) @Min(0) @Max(100_000) Integer weeklyVolumeBags,
      @RequestParam(required = false) @Min(0) @Max(100_000) Integer monthlyDemandBags,
      @RequestParam(required = false) Boolean showContactOnMarket,
      @RequestParam(value = "ghanaCardImage", required = false) MultipartFile ghanaCardImage) {
    var request =
        new UpdateUserProfileRequest(
            phone,
            whatsapp,
            region,
            town,
            address,
            businessName,
            ghanaCardNumber,
            productFocus,
            weeklyVolumeBags,
            monthlyDemandBags,
            showContactOnMarket);
    return ApiResponse.ok(userProfileService.updateProfile(principal.id(), request, ghanaCardImage));
  }
}
