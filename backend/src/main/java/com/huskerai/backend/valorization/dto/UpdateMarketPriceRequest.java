package com.huskerai.backend.valorization.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record UpdateMarketPriceRequest(
    @NotNull @DecimalMin(value = "0.01", message = "must be a positive price") BigDecimal pricePerKgGhs,
    String source) {}
