package com.cnpm.careerrecommendation.module.profile.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PreferredWardDto(
        @NotBlank(message = "Mã phường/xã không được để trống.")
        @Size(max = 10, message = "Mã phường/xã không được vượt quá 10 ký tự.")
        String code,
        @NotBlank(message = "Tên phường/xã không được để trống.")
        @Size(max = 150, message = "Tên phường/xã không được vượt quá 150 ký tự.")
        String name) {
}
