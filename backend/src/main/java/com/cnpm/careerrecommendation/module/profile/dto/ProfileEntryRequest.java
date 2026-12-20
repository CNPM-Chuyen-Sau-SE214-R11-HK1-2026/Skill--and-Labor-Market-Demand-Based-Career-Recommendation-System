package com.cnpm.careerrecommendation.module.profile.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record ProfileEntryRequest(
        @NotBlank(message = "Loại mục hồ sơ là bắt buộc.")
        @Pattern(regexp = "EDUCATION|CERTIFICATION|EXPERIENCE|PROJECT|ACHIEVEMENT",
                message = "entryType phải là EDUCATION, CERTIFICATION, EXPERIENCE, PROJECT hoặc ACHIEVEMENT.")
        String entryType,
        @NotBlank(message = "Tiêu đề là bắt buộc.")
        @Size(max = 200)
        String title,
        @Size(max = 200)
        String organization,
        @Size(max = 150)
        String location,
        LocalDate startDate,
        LocalDate endDate,
        Boolean current,
        @Size(max = 2000)
        String description,
        @Size(max = 500)
        String credentialUrl) {
}
