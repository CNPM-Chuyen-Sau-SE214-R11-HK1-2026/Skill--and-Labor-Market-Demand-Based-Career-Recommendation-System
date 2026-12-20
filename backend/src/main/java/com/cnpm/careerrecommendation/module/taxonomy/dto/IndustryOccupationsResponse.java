package com.cnpm.careerrecommendation.module.taxonomy.dto;

import java.util.List;

/**
 * Distinct occupation industry paired with its standardized occupations for profile selection.
 */
public record IndustryOccupationsResponse(
        String industry,
        List<IndustryOccupationOption> occupations) {

    public record IndustryOccupationOption(
            Long id,
            String title,
            String groupName) {
    }
}
