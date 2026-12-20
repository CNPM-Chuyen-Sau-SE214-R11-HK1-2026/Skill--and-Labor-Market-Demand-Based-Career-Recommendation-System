package com.cnpm.careerrecommendation.module.jobs.dto;

import java.util.List;

public record JobFilterOptionsResponse(
        List<OccupationFilterOption> occupations,
        List<CompanyFilterOption> companies,
        List<String> industries,
        List<String> locations,
        List<String> workModes,
        List<String> experienceLevels) {

    public record OccupationFilterOption(Long id, String code, String title) {
    }

    public record CompanyFilterOption(Long id, String name, String industry) {
    }
}
