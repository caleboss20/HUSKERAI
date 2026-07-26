package com.huskerai.backend.user;

/** Who is acting through the platform. ADMIN is never self-assignable via registration. */
public enum UserRole {
  FARMER,
  AGGREGATOR,
  MANUFACTURER,
  ADMIN
}
