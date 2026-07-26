package com.huskerai.backend.user;

import com.huskerai.backend.common.exception.ResourceNotFoundException;
import com.huskerai.backend.user.dto.UpdateProfileRequest;
import com.huskerai.backend.user.dto.UserSummaryResponse;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class UserService {

  private final UserRepository userRepository;

  public UserSummaryResponse getProfile(UUID userId) {
    return UserSummaryResponse.from(requireUser(userId));
  }

  @Transactional
  public UserSummaryResponse updateProfile(UUID userId, UpdateProfileRequest request) {
    User user = requireUser(userId);
    if (request.fullName() != null && !request.fullName().isBlank()) {
      user.setFullName(request.fullName().trim());
    }
    if (request.region() != null) {
      user.setRegion(request.region().isBlank() ? null : request.region().trim());
    }
    return UserSummaryResponse.from(userRepository.save(user));
  }

  private User requireUser(UUID userId) {
    return userRepository
        .findById(userId)
        .orElseThrow(() -> ResourceNotFoundException.of("User", userId));
  }
}
