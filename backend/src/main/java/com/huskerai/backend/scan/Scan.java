package com.huskerai.backend.scan;

import com.huskerai.backend.common.BaseEntity;
import com.huskerai.backend.common.HuskGrade;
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

@Entity
@Table(name = "scans")
@Getter
@Setter
@NoArgsConstructor
public class Scan extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "user_id", nullable = false)
  private User user;

  @Column(name = "image_key", nullable = false)
  private String imageKey;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 5)
  private HuskGrade grade;

  @Column(nullable = false)
  private Double confidence;

  @Column(name = "husk_count", nullable = false)
  private Integer huskCount;

  @Column(name = "moisture_estimate_percent", nullable = false)
  private Double moistureEstimatePercent;

  @Column(name = "model_version", nullable = false)
  private String modelVersion;

  /** Farmer-reported (e.g. weighed on a scale) - null until they weigh the batch. */
  @Column(name = "fresh_weight_kg")
  private BigDecimal freshWeightKg;
}
