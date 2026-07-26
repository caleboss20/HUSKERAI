package com.huskerai.backend.user.dto;

import com.huskerai.backend.user.EndBuyerCategory;
import jakarta.validation.constraints.NotNull;

public record UpdateEndBuyerCategoryRequest(@NotNull EndBuyerCategory category) {}
