package com.huskerai.backend.marketplace.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.UUID;

public record CreateListingRequest(
    @NotNull UUID scanId,
    @NotNull @DecimalMin(value = "0.01", message = "must be a positive price") BigDecimal pricePerKgGhs) {}
