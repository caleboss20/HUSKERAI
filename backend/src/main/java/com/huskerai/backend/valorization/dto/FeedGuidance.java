package com.huskerai.backend.valorization.dto;

import java.util.List;

public record FeedGuidance(String summary, List<FeedRecommendationResponse> recommendations) {}
