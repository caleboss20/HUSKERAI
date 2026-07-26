package com.huskerai.backend.marketplace.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * {@code quantityBags} is the negotiated amount for this order, which may be less than a
 * SELLING-direction listing's total (the frontend's qty stepper lets a buyer request a partial
 * amount) - accepting/completing an order still resolves the whole listing, though, since true
 * partial-fulfillment inventory tracking is out of scope for this pass.
 */
public record CreateOrderRequest(
    @NotNull @Positive Integer quantityBags, @Size(max = 1000) String message) {}
