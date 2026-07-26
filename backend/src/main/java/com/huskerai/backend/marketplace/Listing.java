package com.huskerai.backend.marketplace;

import com.huskerai.backend.common.BaseEntity;
import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.scan.Scan;
import com.huskerai.backend.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * A tradeable position in the marketplace, unified across all three trade shapes the app actually
 * needs: a farmer selling a graded raw-husk batch ({@code SELLING+RAW_HUSK}, sourced from a real
 * {@link Scan} - {@code quantityKg}/{@code grade}/{@code estimatedValue} snapshotted from it at
 * creation so an active listing doesn't drift if the scan is edited later), a manufacturer's
 * standing offer to buy raw husk at a given grade/rate ({@code BUYING+RAW_HUSK}, no scan, no fixed
 * quantity - it's open-ended), and a manufacturer selling a finished product ({@code
 * SELLING+PROCESSED}, no scan/grade, quantity is manually declared). {@link #scan}, {@link #grade},
 * {@link #quantityKg}, and {@link #estimatedValue} are therefore all optional at the entity level;
 * {@link ListingService#create} enforces which combination is required for each direction/kind pair.
 */
@Entity
@Table(name = "listings")
@Getter
@Setter
@NoArgsConstructor
public class Listing extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "owner_id", nullable = false)
  private User owner;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "scan_id")
  private Scan scan;

  @Enumerated(EnumType.STRING)
  @Column(length = 5)
  private HuskGrade grade;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 10)
  private ListingDirection direction;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 10)
  private ListingKind kind;

  /** User-facing headline, e.g. "Grade A fresh husks" - free text, shown on marketplace cards. */
  @Column(length = 150)
  private String title;

  /** Only meaningful for {@code kind=PROCESSED} (e.g. "Poultry feed", "Biochar"). */
  @Column(name = "product_type")
  private String productType;

  /** Total available quantity - null for {@code direction=BUYING} (an open-ended standing offer). */
  @Column(name = "quantity_kg")
  private BigDecimal quantityKg;

  @Column(name = "price_per_kg", nullable = false)
  private BigDecimal pricePerKg;

  /** Only set when derived from a real scan's AI value estimate ({@code SELLING+RAW_HUSK}). */
  @Column(name = "estimated_value")
  private BigDecimal estimatedValue;

  private String region;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private ListingStatus status;
}
