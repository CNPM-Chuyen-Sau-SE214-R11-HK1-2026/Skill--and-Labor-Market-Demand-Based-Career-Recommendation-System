package com.cnpm.careerrecommendation.module.admin.moderation;

import com.cnpm.careerrecommendation.module.jobs.dto.JobSkillDto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class ModerationDtos {
    private ModerationDtos() {}

    public record ModerationDecisionRequest(
            @NotBlank(message = "Quyết định kiểm duyệt là bắt buộc.")
            @Pattern(regexp = "APPROVE|REQUEST_CHANGES|REJECT|HIDE",
                    message = "Quyết định phải là APPROVE, REQUEST_CHANGES, REJECT hoặc HIDE.")
            String action,
            @Size(max = 500, message = "Lý do tối đa 500 ký tự.")
            String reason) {
    }

    public record CompanyModerationResponse(
            Long id,
            String name,
            String taxCode,
            String website,
            String industry,
            String location,
            String description,
            String contactEmail,
            boolean demo,
            String moderationStatus,
            String moderationReason,
            Long moderatedById,
            String moderatedByLabel,
            Instant moderatedAt,
            Instant createdAt) {
    }

    public record JobModerationResponse(
            Long id,
            Long companyId,
            String companyName,
            String companyStatus,
            Long occupationId,
            String occupationTitle,
            String title,
            String location,
            String workMode,
            String experienceLevel,
            BigDecimal salaryMin,
            BigDecimal salaryMax,
            String description,
            String requirements,
            String benefits,
            LocalDate applicationDeadline,
            String jobStatus,
            List<JobSkillDto> skills,
            boolean demo,
            String moderationStatus,
            String moderationReason,
            Long moderatedById,
            String moderatedByLabel,
            Instant moderatedAt,
            Instant createdAt) {
    }

    public record PublicCompanyResponse(
            Long id,
            String name,
            String website,
            String industry,
            String location,
            String description,
            boolean demo) {
    }

    public record PublicJobResponse(
            Long id,
            Long companyId,
            String companyName,
            String title,
            String location,
            String workMode,
            BigDecimal salaryMin,
            BigDecimal salaryMax,
            String description,
            String requirements,
            boolean demo) {
    }

    public record ModerationSummaryResponse(
            long companiesPending,
            long companiesApproved,
            long companiesNeedsChanges,
            long companiesRejected,
            long companiesHidden,
            long jobsPending,
            long jobsApproved,
            long jobsNeedsChanges,
            long jobsRejected,
            long jobsHidden) {
    }
}
