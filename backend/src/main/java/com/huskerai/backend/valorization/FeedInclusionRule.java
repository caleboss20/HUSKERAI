package com.huskerai.backend.valorization;

import com.huskerai.backend.common.BaseEntity;
import com.huskerai.backend.common.HuskGrade;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * CRIG-validated safe feed-inclusion rate per animal type and husk grade. Deliberately data-driven
 * (not hardcoded in a switch statement) so it stays admin-updatable as CRIG research evolves,
 * per the proposal's own framing of the recommendation engine.
 */
@Entity
@Table(name = "feed_inclusion_rules")
@Getter
@Setter
@NoArgsConstructor
public class FeedInclusionRule extends BaseEntity {

  @Enumerated(EnumType.STRING)
  @Column(name = "animal_type", nullable = false, length = 20)
  private AnimalType animalType;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 5)
  private HuskGrade grade;

  @Column(name = "max_inclusion_rate_percent", nullable = false)
  private BigDecimal maxInclusionRatePercent;

  @Enumerated(EnumType.STRING)
  @Column(name = "processing_method", nullable = false, length = 30)
  private ProcessingMethod processingMethod;

  @Column(columnDefinition = "text")
  private String notes;

  @Column(name = "source_citation")
  private String sourceCitation;
}
