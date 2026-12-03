package com.cnpm.careerrecommendation.module.profile.dto;

import java.time.Instant;

public record SavedOccupationResponse(Long occupationId, String occupationCode,
                                      String occupationTitle, String industry, Instant savedAt) {
}
