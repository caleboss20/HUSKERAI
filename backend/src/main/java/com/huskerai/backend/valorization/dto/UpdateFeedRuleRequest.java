package com.huskerai.backend.valorization.dto;

import com.huskerai.backend.valorization.ProcessingMethod;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record UpdateFeedRuleRequest(
    @NotNull @DecimalMin("0") @DecimalMax("100") BigDecimal maxInclusionRatePercent,
    @NotNull ProcessingMethod processingMethod,
    String notes,
    String sourceCitation) {}
