package com.huskerai.backend.scan;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ScanGradeBreakdownRepository extends JpaRepository<ScanGradeBreakdown, UUID> {

  List<ScanGradeBreakdown> findByScan_Id(UUID scanId);
}
