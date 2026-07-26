package com.huskerai.backend.user.dto;

import com.huskerai.backend.user.UserRole;
import jakarta.validation.constraints.NotNull;

public record UpdateUserRoleRequest(@NotNull UserRole role) {}
