package com.huskerai.backend.user;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserProfileRepository extends JpaRepository<UserProfile, UUID> {

  Optional<UserProfile> findByUser_Id(UUID userId);

  List<UserProfile> findByUser_IdIn(Collection<UUID> userIds);
}
