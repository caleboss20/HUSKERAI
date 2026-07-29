package com.huskerai.backend.scan;

import com.huskerai.backend.common.BaseEntity;
import com.huskerai.backend.common.HuskGrade;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One row per grade present in a scan's per-husk breakdown - a plain single-grade scan has
 * exactly one row. */
@Entity
@Table(name = "scan_grade_breakdown")
@Getter
@Setter
@NoArgsConstructor
public class ScanGradeBreakdown extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "scan_id", nullable = false)
  private Scan scan;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 5)
  private HuskGrade grade;

  @Column(name = "husk_count", nullable = false)
  private Integer huskCount;
}
