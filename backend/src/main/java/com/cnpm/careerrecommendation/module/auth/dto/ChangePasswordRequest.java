package com.cnpm.careerrecommendation.module.auth.dto;

import com.cnpm.careerrecommendation.common.validation.Utf8Password;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Change password for the signed-in user; the current password must be confirmed. */
public record ChangePasswordRequest(
        @NotBlank @Size(max = 64) String currentPassword,
        @NotBlank @Size(min = 8, max = 64) @Utf8Password String newPassword) {

    @Override
    public String toString() { return "ChangePasswordRequest[REDACTED]"; }
}
