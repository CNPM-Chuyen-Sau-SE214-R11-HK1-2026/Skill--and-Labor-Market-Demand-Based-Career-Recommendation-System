package com.cnpm.careerrecommendation.module.admin.moderation;

import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.repository.CompanyRepository;
import com.cnpm.careerrecommendation.common.repository.JobPostingRepository;
import com.cnpm.careerrecommendation.module.admin.audit.AdminAuditService;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.CompanyModerationResponse;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.JobModerationResponse;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.ModerationDecisionRequest;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.ModerationSummaryResponse;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.PublicCompanyResponse;
import com.cnpm.careerrecommendation.module.admin.moderation.ModerationDtos.PublicJobResponse;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ModerationService {

    public static final String STATUS_PENDING = "PENDING";
    public static final String STATUS_APPROVED = "APPROVED";
    public static final String STATUS_NEEDS_CHANGES = "NEEDS_CHANGES";
    public static final String STATUS_REJECTED = "REJECTED";
    public static final String STATUS_HIDDEN = "HIDDEN";

    private static final Set<String> VALID_STATUSES = Set.of(
            STATUS_PENDING, STATUS_APPROVED, STATUS_NEEDS_CHANGES, STATUS_REJECTED, STATUS_HIDDEN);

    private final CompanyRepository companyRepository;
    private final JobPostingRepository jobPostingRepository;
    private final AdminAuditService auditService;

    public ModerationService(CompanyRepository companyRepository,
                             JobPostingRepository jobPostingRepository,
                             AdminAuditService auditService) {
        this.companyRepository = companyRepository;
        this.jobPostingRepository = jobPostingRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public ModerationSummaryResponse getSummary() {
        return new ModerationSummaryResponse(
                companyRepository.countByModerationStatus(STATUS_PENDING),
                companyRepository.countByModerationStatus(STATUS_APPROVED),
                companyRepository.countByModerationStatus(STATUS_NEEDS_CHANGES),
                companyRepository.countByModerationStatus(STATUS_REJECTED),
                companyRepository.countByModerationStatus(STATUS_HIDDEN),
                jobPostingRepository.countByModerationStatus(STATUS_PENDING),
                jobPostingRepository.countByModerationStatus(STATUS_APPROVED),
                jobPostingRepository.countByModerationStatus(STATUS_NEEDS_CHANGES),
                jobPostingRepository.countByModerationStatus(STATUS_REJECTED),
                jobPostingRepository.countByModerationStatus(STATUS_HIDDEN));
    }

    @Transactional(readOnly = true)
    public List<CompanyModerationResponse> listCompanies(String status) {
        List<CompanyEntity> items;
        if (status != null && !status.isBlank()) {
            String normalized = normalizeStatus(status);
            items = companyRepository.findByModerationStatusOrderByCreatedAtDescIdDesc(normalized);
        } else {
            items = companyRepository.findAllByOrderByCreatedAtDescIdDesc();
        }
        return items.stream().map(this::toCompanyResponse).toList();
    }

    @Transactional
    public CompanyModerationResponse moderateCompany(Long companyId,
                                                     ModerationDecisionRequest request,
                                                     Long actorId,
                                                     String actorLabel) {
        CompanyEntity company = companyRepository.findById(companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COMPANY_NOT_FOUND",
                        "Không tìm thấy hồ sơ doanh nghiệp."));

        String action = normalizeAction(request.action());
        String reason = request.reason() == null ? "" : request.reason().trim();
        String targetStatus = resolveStatus(action, reason);

        if (STATUS_APPROVED.equals(targetStatus)) {
            if (isBlank(company.getName()) || isBlank(company.getTaxCode())
                    || isBlank(company.getContactEmail()) || isBlank(company.getIndustry())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INCOMPLETE_MODERATION_ITEM",
                        "Hồ sơ doanh nghiệp thiếu thông tin bắt buộc (tên, mã số thuế, ngành nghề, email liên hệ) nên chưa thể duyệt.");
            }
        }

        company.setModerationStatus(targetStatus);
        company.setModerationReason(reason.isEmpty() ? null : reason);
        company.setModeratedById(actorId);
        company.setModeratedByLabel(actorLabel);
        company.setModeratedAt(OffsetDateTime.now());
        CompanyEntity saved = companyRepository.saveAndFlush(company);

        auditService.record(actorId, actorLabel, "MODERATION_COMPANY_" + action, "COMPANY", saved.getId(),
                "Kiểm duyệt doanh nghiệp '" + saved.getName() + "' -> " + targetStatus
                        + (reason.isEmpty() ? "" : " | Lý do: " + reason));
        return toCompanyResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<JobModerationResponse> listJobs(String status) {
        List<JobPostingEntity> items;
        if (status != null && !status.isBlank()) {
            String normalized = normalizeStatus(status);
            items = jobPostingRepository.findByModerationStatusOrderByCreatedAtDescIdDesc(normalized);
        } else {
            items = jobPostingRepository.findAllByOrderByCreatedAtDescIdDesc();
        }
        return items.stream().map(this::toJobResponse).toList();
    }

    @Transactional
    public JobModerationResponse moderateJob(Long jobId,
                                             ModerationDecisionRequest request,
                                             Long actorId,
                                             String actorLabel) {
        JobPostingEntity job = jobPostingRepository.findById(jobId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "JOB_POSTING_NOT_FOUND",
                        "Không tìm thấy tin tuyển dụng."));

        String action = normalizeAction(request.action());
        String reason = request.reason() == null ? "" : request.reason().trim();
        String targetStatus = resolveStatus(action, reason);

        if (STATUS_APPROVED.equals(targetStatus)) {
            if (isBlank(job.getTitle()) || isBlank(job.getDescription()) || isBlank(job.getRequirements())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INCOMPLETE_MODERATION_ITEM",
                        "Tin tuyển dụng thiếu thông tin bắt buộc (tiêu đề, mô tả, yêu cầu) nên chưa thể duyệt.");
            }
        }

        job.setModerationStatus(targetStatus);
        job.setModerationReason(reason.isEmpty() ? null : reason);
        job.setModeratedById(actorId);
        job.setModeratedByLabel(actorLabel);
        job.setModeratedAt(OffsetDateTime.now());
        JobPostingEntity saved = jobPostingRepository.saveAndFlush(job);

        auditService.record(actorId, actorLabel, "MODERATION_JOB_" + action, "JOB_POSTING", saved.getId(),
                "Kiểm duyệt tin tuyển dụng '" + saved.getTitle() + "' -> " + targetStatus
                        + (reason.isEmpty() ? "" : " | Lý do: " + reason));
        return toJobResponse(saved);
    }

    private String resolveStatus(String action, String reason) {
        return switch (action) {
            case "APPROVE" -> STATUS_APPROVED;
            case "REQUEST_CHANGES" -> {
                requireReason(reason, "Vui lòng nhập nội dung cần bổ sung khi yêu cầu chỉnh sửa.");
                yield STATUS_NEEDS_CHANGES;
            }
            case "REJECT" -> {
                requireReason(reason, "Vui lòng nhập lý do khi từ chối.");
                yield STATUS_REJECTED;
            }
            case "HIDE" -> {
                requireReason(reason, "Vui lòng nhập lý do khi tạm ẩn/gỡ nội dung.");
                yield STATUS_HIDDEN;
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MODERATION_ACTION",
                    "Hành động kiểm duyệt không hợp lệ.");
        };
    }

    private void requireReason(String reason, String message) {
        if (reason == null || reason.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MODERATION_REASON_REQUIRED", message);
        }
    }

    private String normalizeStatus(String status) {
        String normalized = status.trim().toUpperCase();
        if (!VALID_STATUSES.contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MODERATION_STATUS",
                    "Trạng thái kiểm duyệt không hợp lệ.");
        }
        return normalized;
    }

    private String normalizeAction(String action) {
        if (action == null || action.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MODERATION_ACTION",
                    "Hành động kiểm duyệt là bắt buộc.");
        }
        return action.trim().toUpperCase();
    }

    private boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    @Transactional(readOnly = true)
    public List<PublicCompanyResponse> listApprovedCompanies() {
        return companyRepository.findByModerationStatusOrderByCreatedAtDescIdDesc(STATUS_APPROVED)
                .stream()
                .map(c -> new PublicCompanyResponse(
                        c.getId(), c.getName(), c.getWebsite(), c.getIndustry(),
                        c.getLocation(), c.getDescription(), c.isDemo()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PublicJobResponse> listApprovedJobs() {
        return jobPostingRepository
                .findByModerationStatusAndCompanyModerationStatusOrderByCreatedAtDescIdDesc(
                        STATUS_APPROVED, STATUS_APPROVED)
                .stream()
                .map(j -> new PublicJobResponse(
                        j.getId(), j.getCompany().getId(), j.getCompany().getName(),
                        j.getTitle(), j.getLocation(), j.getWorkMode(),
                        j.getSalaryMin(), j.getSalaryMax(),
                        j.getDescription(), j.getRequirements(), j.isDemo()))
                .toList();
    }

    private CompanyModerationResponse toCompanyResponse(CompanyEntity c) {
        return new CompanyModerationResponse(
                c.getId(), c.getName(), c.getTaxCode(), c.getWebsite(), c.getIndustry(),
                c.getLocation(), c.getDescription(), c.getContactEmail(), c.isDemo(),
                c.getModerationStatus(), c.getModerationReason(),
                c.getModeratedById(), c.getModeratedByLabel(),
                c.getModeratedAt() == null ? null : c.getModeratedAt().toInstant(),
                c.getCreatedAt() == null ? null : c.getCreatedAt().toInstant());
    }

    private JobModerationResponse toJobResponse(JobPostingEntity j) {
        return new JobModerationResponse(
                j.getId(), j.getCompany().getId(), j.getCompany().getName(), j.getCompany().getModerationStatus(),
                j.getTitle(), j.getLocation(), j.getWorkMode(), j.getSalaryMin(), j.getSalaryMax(),
                j.getDescription(), j.getRequirements(), j.isDemo(),
                j.getModerationStatus(), j.getModerationReason(),
                j.getModeratedById(), j.getModeratedByLabel(),
                j.getModeratedAt() == null ? null : j.getModeratedAt().toInstant(),
                j.getCreatedAt() == null ? null : j.getCreatedAt().toInstant());
    }
}
