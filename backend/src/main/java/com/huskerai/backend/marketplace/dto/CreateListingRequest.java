package com.huskerai.backend.marketplace.dto;

import com.huskerai.backend.common.HuskGrade;
import com.huskerai.backend.marketplace.ListingDirection;
import com.huskerai.backend.marketplace.ListingKind;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.UUID;

/**
 * Which fields are actually required depends on {@code direction}/{@code kind} -
 * {@code ListingService.create} enforces the exact combination (see its javadoc); everything
 * beyond {@code direction}/{@code kind}/{@code pricePerBagGhs} is optional at the DTO level.
 */
public record CreateListingRequest(
    @NotNull ListingDirection direction,
    @NotNull ListingKind kind,
    @Size(max = 150) String title,
    UUID scanId,
    HuskGrade grade,
    @Size(max = 100) String productType,
    @NotNull @DecimalMin(value = "0.01", message = "must be a positive price") BigDecimal pricePerBagGhs,
    @Positive Integer quantityBags) {}
