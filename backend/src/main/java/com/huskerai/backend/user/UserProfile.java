package com.huskerai.backend.user;

import com.huskerai.backend.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * The rich, role-conditional business/KYC-ish profile collected by CompleteProfileScreen - kept
 * separate from {@link User} (which stays focused on auth identity) since it's a distinct concern
 * completed in a later onboarding step, not at registration. "Verified" is deliberately just
 * "has a Ghana Card image been submitted" - no real NIA verification exists (a documented future
 * integration point, matching the frontend's own comment to the same effect).
 */
@Entity
@Table(name = "user_profiles")
@Getter
@Setter
@NoArgsConstructor
public class UserProfile extends BaseEntity {

  @OneToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "user_id", nullable = false, unique = true)
  private User user;

  private String phone;
  private String whatsapp;
  private String region;
  private String town;
  private String address;

  @Column(name = "business_name")
  private String businessName;

  @Column(name = "ghana_card_number")
  private String ghanaCardNumber;

  @Column(name = "ghana_card_image_key")
  private String ghanaCardImageKey;

  @Enumerated(EnumType.STRING)
  @Column(name = "product_focus", length = 20)
  private ProductFocus productFocus;

  @Column(name = "weekly_volume_bags")
  private Integer weeklyVolumeBags;

  @Column(name = "monthly_demand_bags")
  private Integer monthlyDemandBags;

  @Column(name = "show_contact_on_market", nullable = false)
  private boolean showContactOnMarket = true;

  @Enumerated(EnumType.STRING)
  @Column(name = "end_buyer_category", length = 30)
  private EndBuyerCategory endBuyerCategory;

  @Column(nullable = false)
  private boolean completed;
}
