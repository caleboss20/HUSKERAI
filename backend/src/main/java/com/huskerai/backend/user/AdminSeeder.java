package com.huskerai.backend.user;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Bootstraps the first ADMIN account on startup, if none exists yet. Necessary because
 * registration deliberately refuses the ADMIN role (see {@code AuthService.register}) - without
 * this there would be no way to ever get an admin account into the system at all.
 *
 * <p>{@code app.admin-seed.password} MUST be overridden via {@code ADMIN_SEED_PASSWORD} for any
 * real deployment - the default is a well-known placeholder, fine for local dev only.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdminSeeder implements ApplicationRunner {

  private final UserRepository userRepository;
  private final PasswordEncoder passwordEncoder;
  private final AdminSeedProperties adminSeedProperties;

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    if (userRepository.existsByRole(UserRole.ADMIN)) {
      return;
    }

    User admin = new User();
    admin.setFullName("Husker AI Admin");
    admin.setEmail(adminSeedProperties.email().trim().toLowerCase());
    admin.setPasswordHash(passwordEncoder.encode(adminSeedProperties.password()));
    admin.setRole(UserRole.ADMIN);
    admin.setStatus(UserStatus.ACTIVE);
    admin.setEmailVerified(true);
    userRepository.save(admin);

    log.info("Seeded initial admin account: {}", admin.getEmail());
  }
}
