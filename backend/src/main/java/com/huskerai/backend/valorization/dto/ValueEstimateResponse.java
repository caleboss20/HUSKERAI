package com.huskerai.backend.valorization.dto;

import java.math.BigDecimal;

public record ValueEstimateResponse(
    BigDecimal freshWeightKg,
    BigDecimal driedWeightKg,
    Integer suggestedBags,
    BigDecimal referencePricePerKg,
    BigDecimal pricePerBagGhs,
    BigDecimal gradeMultiplier,
    BigDecimal estimatedValue,
    String currency) {}
