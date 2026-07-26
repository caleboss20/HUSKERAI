package com.huskerai.backend.valorization;

import com.huskerai.backend.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Reference price (GHS/kg) for a conventional feed ingredient CPH can replace. One row per
 * ingredient - always "current price", admin-updatable rather than a full price-history table
 * (not needed for value estimation, which only ever wants the latest figure).
 */
@Entity
@Table(name = "market_prices")
@Getter
@Setter
@NoArgsConstructor
public class MarketPrice extends BaseEntity {

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, unique = true, length = 30)
  private FeedIngredient ingredient;

  @Column(name = "price_per_kg", nullable = false)
  private BigDecimal pricePerKg;

  @Column(name = "effective_date", nullable = false)
  private LocalDate effectiveDate;

  private String source;
}
