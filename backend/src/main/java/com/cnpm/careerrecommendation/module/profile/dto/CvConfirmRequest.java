package com.cnpm.careerrecommendation.module.profile.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.util.List;

public record CvConfirmRequest(
        @NotEmpty(message = "Danh sách kỹ năng xác nhận không được rỗng.")
        @Valid
        List<ConfirmedSkillItem> skills) {

    public record ConfirmedSkillItem(
            @NotNull(message = "skillId là bắt buộc.")
            Long skillId,
            @NotNull(message = "proficiencyLevel là bắt buộc.")
            @Pattern(regexp = "BEGINNER|INTERMEDIATE|ADVANCED|EXPERT",
                    message = "proficiencyLevel phải là BEGINNER, INTERMEDIATE, ADVANCED hoặc EXPERT.")
            String proficiencyLevel,
            @DecimalMin(value = "0.0", message = "Số năm kinh nghiệm không được âm.")
            @DecimalMax(value = "999.9", message = "Số năm kinh nghiệm tối đa 999.9.")
            BigDecimal yearsExperience) {
    }
}
