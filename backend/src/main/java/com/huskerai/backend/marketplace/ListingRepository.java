package com.huskerai.backend.marketplace;

import com.huskerai.backend.common.HuskGrade;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ListingRepository extends JpaRepository<Listing, UUID> {

  Page<Listing> findByOwner_IdOrderByCreatedAtDesc(UUID ownerId, Pageable pageable);

  Page<Listing> findByOwner_IdAndDirectionAndKindAndStatusOrderByCreatedAtDesc(
      UUID ownerId, ListingDirection direction, ListingKind kind, ListingStatus status, Pageable pageable);

  @Query(
      "select l from Listing l where "
          + "(:region is null or l.region = :region) and "
          + "(:grade is null or l.grade = :grade) and "
          + "(:status is null or l.status = :status) and "
          + "(:direction is null or l.direction = :direction) and "
          + "(:kind is null or l.kind = :kind)")
  Page<Listing> search(
      @Param("region") String region,
      @Param("grade") HuskGrade grade,
      @Param("status") ListingStatus status,
      @Param("direction") ListingDirection direction,
      @Param("kind") ListingKind kind,
      Pageable pageable);
}
