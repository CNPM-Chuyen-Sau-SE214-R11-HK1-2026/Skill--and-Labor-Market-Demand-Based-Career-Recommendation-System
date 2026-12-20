package com.cnpm.careerrecommendation.module.jobs.dto;

import java.util.List;

public record JobRecommendationListResponse(
        JobRecommendationStatus status,
        String message,
        List<JobRecommendationResponse> items) {
}
