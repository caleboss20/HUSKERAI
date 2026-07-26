package com.huskerai.backend.valorization.dto;

import com.huskerai.backend.valorization.FeedIngredient;
import com.huskerai.backend.valorization.MarketPrice;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

public record MarketPriceResponse(
    UUID id, FeedIngredient ingredient, BigDecimal pricePerKg, LocalDate effectiveDate, String source) {

  public static MarketPriceResponse from(MarketPrice price) {
    return new MarketPriceResponse(
        price.getId(), price.getIngredient(), price.getPricePerKg(), price.getEffectiveDate(), price.getSource());
  }
}
