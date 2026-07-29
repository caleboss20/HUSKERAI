import { apiRequest, setTokens } from './client';
import type {
  ApiOtpPurpose,
  AuthTokensResponse,
  OtpChallengeResponse,
  OtpVerifyResult,
} from './types';

export function register(fullName: string, email: string, password: string) {
  return apiRequest<OtpChallengeResponse>('/auth/register', {
    method: 'POST',
    body: { fullName, email, password },
    auth: false,
  });
}

/** No OTP step, unlike register/reset - persists tokens directly, same as refresh(). */
export async function login(email: string, password: string) {
  const tokens = await apiRequest<AuthTokensResponse>('/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  });
  await setTokens(tokens);
  return tokens;
}

/** On REGISTER/LOGIN purpose, persists the returned tokens so subsequent calls are authenticated. */
export async function verifyOtp(email: string, code: string, purpose: ApiOtpPurpose) {
  const result = await apiRequest<OtpVerifyResult>('/auth/otp/verify', {
    method: 'POST',
    body: { email, code, purpose },
    auth: false,
  });
  if (result.tokens) {
    await setTokens(result.tokens);
  }
  return result;
}

export function resendOtp(email: string, purpose: ApiOtpPurpose) {
  return apiRequest<void>('/auth/otp/resend', {
    method: 'POST',
    body: { email, purpose },
    auth: false,
  });
}

export function forgotPassword(email: string) {
  return apiRequest<void>('/auth/forgot-password', {
    method: 'POST',
    body: { email },
    auth: false,
  });
}

export function resetPassword(resetToken: string, newPassword: string) {
  return apiRequest<void>('/auth/reset-password', {
    method: 'POST',
    body: { resetToken, newPassword },
    auth: false,
  });
}

export async function refresh(refreshToken: string) {
  const tokens = await apiRequest<AuthTokensResponse>('/auth/refresh', {
    method: 'POST',
    body: { refreshToken },
    auth: false,
  });
  await setTokens(tokens);
  return tokens;
}

export function logoutRequest(refreshToken: string) {
  return apiRequest<void>('/auth/logout', {
    method: 'POST',
    body: { refreshToken },
  });
}
