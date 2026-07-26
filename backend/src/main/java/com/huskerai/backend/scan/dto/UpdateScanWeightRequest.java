package com.huskerai.backend.scan.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record UpdateScanWeightRequest(
    @NotNull @DecimalMin(value = "0.01", message = "must be a positive weight") BigDecimal freshWeightKg) {}
