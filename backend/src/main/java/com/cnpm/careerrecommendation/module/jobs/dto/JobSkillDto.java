package com.cnpm.careerrecommendation.module.jobs.dto;

public record JobSkillDto(
        Long skillId,
        String code,
        String name,
        boolean required) {
}
