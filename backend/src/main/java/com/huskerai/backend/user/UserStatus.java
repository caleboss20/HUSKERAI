package com.huskerai.backend.user;

public enum UserStatus {
  /** Registered but hasn't completed the OTP challenge yet - cannot log in. */
  PENDING_VERIFICATION,
  ACTIVE,
  SUSPENDED
}
