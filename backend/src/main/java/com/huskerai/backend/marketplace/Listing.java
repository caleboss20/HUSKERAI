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
 * A farmer's sellable graded husk batch. {@code quantityKg}, {@code grade}, and
 * {@code estimatedValue} are snapshotted from the source {@link Scan} at creation time -
 * deliberately not live-recomputed, so an active listing (and any order against it) doesn't
 * silently drift if the farmer later edits the scan's weight or reference market prices change.
 */
@Entity
@Table(name = "listings")
@Getter
@Setter
@NoArgsConstructor
public class Listing extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "farmer_id", nullable = false)
  private User farmer;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "scan_id", nullable = false)
  private Scan scan;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 5)
  private HuskGrade grade;

  @Column(name = "quantity_kg", nullable = false)
  private BigDecimal quantityKg;

  @Column(name = "price_per_kg", nullable = false)
  private BigDecimal pricePerKg;

  @Column(name = "estimated_value", nullable = false)
  private BigDecimal estimatedValue;

  private String region;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private ListingStatus status;
}
