package com.huskerai.backend.valorization;

import com.huskerai.backend.common.HuskGrade;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FeedInclusionRuleRepository extends JpaRepository<FeedInclusionRule, UUID> {

  List<FeedInclusionRule> findByGradeOrderByAnimalType(HuskGrade grade);
}
