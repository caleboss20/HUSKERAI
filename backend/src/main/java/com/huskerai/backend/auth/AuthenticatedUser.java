package com.huskerai.backend.auth;

import com.huskerai.backend.user.UserRole;
import java.util.UUID;

/** The security principal carried in the {@code SecurityContext} for JWT-authenticated requests. */
public record AuthenticatedUser(UUID id, String email, UserRole role) {}
