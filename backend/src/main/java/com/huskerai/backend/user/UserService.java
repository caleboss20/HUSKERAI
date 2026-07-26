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
  private final UserProfileRepository userProfileRepository;

  @Transactional(readOnly = true)
  public UserSummaryResponse getProfile(UUID userId) {
    User user = requireUser(userId);
    UserProfile profile = userProfileRepository.findByUser_Id(userId).orElse(null);
    return UserSummaryResponse.from(user, profile);
  }

  @Transactional
  public UserSummaryResponse updateProfile(UUID userId, UpdateProfileRequest request) {
    User user = requireUser(userId);
    if (request.fullName() != null && !request.fullName().isBlank()) {
      user.setFullName(request.fullName().trim());
    }
    user = userRepository.save(user);
    UserProfile profile = userProfileRepository.findByUser_Id(userId).orElse(null);
    return UserSummaryResponse.from(user, profile);
  }

  private User requireUser(UUID userId) {
    return userRepository
        .findById(userId)
        .orElseThrow(() -> ResourceNotFoundException.of("User", userId));
  }
}
