package com.cnpm.careerrecommendation.module.profile.dto;

import java.time.Instant;
import java.time.LocalDate;

public record ProfileEntryResponse(
        Long id,
        String entryType,
        String title,
        String organization,
        String location,
        LocalDate startDate,
        LocalDate endDate,
        boolean current,
        String description,
        String credentialUrl,
        Instant createdAt,
        Instant updatedAt) {
}
