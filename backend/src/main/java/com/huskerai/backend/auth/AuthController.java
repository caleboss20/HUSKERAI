package com.huskerai.backend.auth;

import com.huskerai.backend.auth.dto.AuthTokensResponse;
import com.huskerai.backend.auth.dto.ForgotPasswordRequest;
import com.huskerai.backend.auth.dto.LoginRequest;
import com.huskerai.backend.auth.dto.LogoutRequest;
import com.huskerai.backend.auth.dto.OtpChallengeResponse;
import com.huskerai.backend.auth.dto.OtpResendRequest;
import com.huskerai.backend.auth.dto.OtpVerifyRequest;
import com.huskerai.backend.auth.dto.OtpVerifyResult;
import com.huskerai.backend.auth.dto.RefreshRequest;
import com.huskerai.backend.auth.dto.RegisterRequest;
import com.huskerai.backend.auth.dto.ResetPasswordRequest;
import com.huskerai.backend.common.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

  private final AuthService authService;

  @PostMapping("/register")
  @SecurityRequirements
  public ApiResponse<OtpChallengeResponse> register(@Valid @RequestBody RegisterRequest request) {
    return ApiResponse.ok(authService.register(request));
  }

  @PostMapping("/login")
  @SecurityRequirements
  public ApiResponse<OtpChallengeResponse> login(@Valid @RequestBody LoginRequest request) {
    return ApiResponse.ok(authService.login(request));
  }

  @PostMapping("/otp/verify")
  @SecurityRequirements
  public ApiResponse<OtpVerifyResult> verifyOtp(@Valid @RequestBody OtpVerifyRequest request) {
    return ApiResponse.ok(authService.verifyOtp(request));
  }

  @PostMapping("/otp/resend")
  @SecurityRequirements
  public ApiResponse<Void> resendOtp(@Valid @RequestBody OtpResendRequest request) {
    authService.resendOtp(request);
    return ApiResponse.message("Verification code resent");
  }

  @PostMapping("/refresh")
  @SecurityRequirements
  public ApiResponse<AuthTokensResponse> refresh(@Valid @RequestBody RefreshRequest request) {
    return ApiResponse.ok(authService.refresh(request));
  }

  @PostMapping("/logout")
  public ApiResponse<Void> logout(
      @AuthenticationPrincipal AuthenticatedUser principal,
      @Valid @RequestBody LogoutRequest request) {
    authService.logout(principal, request);
    return ApiResponse.message("Logged out");
  }

  @PostMapping("/forgot-password")
  @SecurityRequirements
  public ApiResponse<Void> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
    authService.forgotPassword(request);
    return ApiResponse.message("If that email exists, a reset code has been sent");
  }

  @PostMapping("/reset-password")
  @SecurityRequirements
  public ApiResponse<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
    authService.resetPassword(request);
    return ApiResponse.message("Password reset successful");
  }
}
