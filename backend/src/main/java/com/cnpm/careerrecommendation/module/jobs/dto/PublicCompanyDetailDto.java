package com.cnpm.careerrecommendation.module.jobs.dto;

public record PublicCompanyDetailDto(
        Long id,
        String name,
        String website,
        String industry,
        String location,
        String description,
        boolean demo) {
}
