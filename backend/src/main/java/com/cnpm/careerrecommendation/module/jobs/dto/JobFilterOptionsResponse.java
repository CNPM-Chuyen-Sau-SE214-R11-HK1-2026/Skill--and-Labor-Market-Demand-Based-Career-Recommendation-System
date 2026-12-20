package com.cnpm.careerrecommendation.module.jobs.dto;

import java.util.List;

public record JobFilterOptionsResponse(
        List<CompanyFilterOption> companies,
        List<String> industries,
        List<String> locations,
        List<String> workModes,
        List<String> experienceLevels) {

    public record CompanyFilterOption(Long id, String name, String industry) {
    }
}
