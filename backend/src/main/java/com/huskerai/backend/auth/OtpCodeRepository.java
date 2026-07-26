package com.huskerai.backend.auth;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OtpCodeRepository extends JpaRepository<OtpCode, UUID> {

  Optional<OtpCode> findTopByUser_IdAndPurposeOrderByCreatedAtDesc(
      UUID userId, OtpPurpose purpose);

  Optional<OtpCode> findTopByUser_IdAndPurposeAndConsumedFalseOrderByCreatedAtDesc(
      UUID userId, OtpPurpose purpose);
}
