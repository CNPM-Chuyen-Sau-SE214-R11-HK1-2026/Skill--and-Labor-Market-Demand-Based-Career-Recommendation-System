package com.cnpm.careerrecommendation.module.profile.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CvTextExtractRequest(
        @NotBlank(message = "Nội dung CV không được để trống.")
        @Size(max = 50000, message = "Nội dung CV tối đa 50.000 ký tự.")
        String text) {
}
