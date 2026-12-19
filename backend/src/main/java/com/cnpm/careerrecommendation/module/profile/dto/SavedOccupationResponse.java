package com.cnpm.careerrecommendation.module.profile.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record SavedOccupationResponse(Long occupationId, String occupationCode,
                                      String occupationTitle, String industry, Instant savedAt,
                                      BigDecimal demandScore) {
}
