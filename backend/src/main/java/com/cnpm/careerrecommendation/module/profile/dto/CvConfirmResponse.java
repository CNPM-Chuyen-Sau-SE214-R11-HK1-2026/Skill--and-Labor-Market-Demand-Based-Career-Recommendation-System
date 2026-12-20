package com.cnpm.careerrecommendation.module.profile.dto;

import java.util.List;

public record CvConfirmResponse(
        int addedCount,
        int updatedCount,
        int skippedCount,
        List<SkillResponse> skills) {
}
