package com.huskerai.backend.marketplace.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/** Every field optional - only what's present gets patched. See {@code ListingService#update}. */
public record UpdateListingRequest(
    @Size(max = 150) String title,
    @Size(max = 100) String productType,
    @DecimalMin(value = "0.01", message = "must be a positive price") BigDecimal pricePerBagGhs,
    @Positive Integer quantityBags) {}
