package com.huskerai.backend.user;

/**
 * Who is acting through the platform. Matches the mobile app's actual 3-role model exactly
 * (farmer / manufacturer / end_buyer) - there is no "aggregator" tier anywhere in the app's UI,
 * so it isn't modeled here. ADMIN is API/back-office only, never self-assignable via registration
 * and never exposed in the mobile app.
 */
public enum UserRole {
  FARMER,
  MANUFACTURER,
  END_BUYER,
  ADMIN
}
