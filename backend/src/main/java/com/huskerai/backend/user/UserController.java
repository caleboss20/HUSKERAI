package com.huskerai.backend.user;

import com.huskerai.backend.auth.AuthenticatedUser;
import com.huskerai.backend.common.ApiResponse;
import com.huskerai.backend.user.dto.UpdateProfileRequest;
import com.huskerai.backend.user.dto.UserSummaryResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {

  private final UserService userService;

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
}
