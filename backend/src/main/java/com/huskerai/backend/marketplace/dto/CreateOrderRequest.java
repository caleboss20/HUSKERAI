package com.huskerai.backend.marketplace.dto;

import jakarta.validation.constraints.Size;

public record CreateOrderRequest(@Size(max = 1000) String message) {}
