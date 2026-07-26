package com.huskerai.backend.user.dto;

import com.huskerai.backend.user.ProductFocus;

/**
 * Built from individual {@code @RequestParam}s (not a {@code @RequestBody}) since the endpoint is
 * multipart - it carries an optional Ghana Card photo alongside these fields, same pattern as
 * {@code ScanController}.
 */
public record UpdateUserProfileRequest(
    String phone,
    String whatsapp,
    String region,
    String town,
    String address,
    String businessName,
    String ghanaCardNumber,
    ProductFocus productFocus,
    Integer weeklyVolumeBags,
    Integer monthlyDemandBags,
    Boolean showContactOnMarket) {}
