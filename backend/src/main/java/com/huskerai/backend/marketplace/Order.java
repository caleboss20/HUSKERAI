package com.huskerai.backend.marketplace;

import com.huskerai.backend.common.BaseEntity;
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
 * A buyer's request against a {@link Listing}, for its full quantity - no partial fulfillment in
 * this phase. {@code quantityKg}/{@code agreedPricePerKg} are snapshotted from the listing at
 * order-creation time for the same reason listings snapshot from scans: a historical negotiation
 * record shouldn't drift if the listing is edited later (in practice it can't be, once reserved -
 * see {@link OrderService} - but the snapshot is the honest source of truth for this order either way).
 */
@Entity
@Table(name = "orders")
@Getter
@Setter
@NoArgsConstructor
public class Order extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "listing_id", nullable = false)
  private Listing listing;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "buyer_id", nullable = false)
  private User buyer;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "seller_id", nullable = false)
  private User seller;

  @Column(name = "quantity_kg", nullable = false)
  private BigDecimal quantityKg;

  @Column(name = "agreed_price_per_kg", nullable = false)
  private BigDecimal agreedPricePerKg;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private OrderStatus status;

  @Column(columnDefinition = "text")
  private String message;
}
