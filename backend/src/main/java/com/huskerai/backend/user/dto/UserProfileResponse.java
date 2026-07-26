package com.huskerai.backend.user.dto;

import com.huskerai.backend.user.EndBuyerCategory;
import com.huskerai.backend.user.ProductFocus;
import com.huskerai.backend.user.UserProfile;

public record UserProfileResponse(
    String phone,
    String whatsapp,
    String region,
    String town,
    String address,
    String businessName,
    String ghanaCardNumber,
    String ghanaCardImageUrl,
    ProductFocus productFocus,
    Integer weeklyVolumeBags,
    Integer monthlyDemandBags,
    boolean showContactOnMarket,
    EndBuyerCategory endBuyerCategory,
    boolean completed,
    boolean verified) {

  /** Before CompleteProfileScreen has ever been submitted, no {@link UserProfile} row exists yet. */
  public static UserProfileResponse empty() {
    return new UserProfileResponse(
        null, null, null, null, null, null, null, null, null, null, null, true, null, false, false);
  }

  public static UserProfileResponse from(UserProfile profile, String ghanaCardImageUrl) {
    if (profile == null) {
      return empty();
    }
    return new UserProfileResponse(
        profile.getPhone(),
        profile.getWhatsapp(),
        profile.getRegion(),
        profile.getTown(),
        profile.getAddress(),
        profile.getBusinessName(),
        profile.getGhanaCardNumber(),
        ghanaCardImageUrl,
        profile.getProductFocus(),
        profile.getWeeklyVolumeBags(),
        profile.getMonthlyDemandBags(),
        profile.isShowContactOnMarket(),
        profile.getEndBuyerCategory(),
        profile.isCompleted(),
        profile.getGhanaCardImageKey() != null);
  }
}
