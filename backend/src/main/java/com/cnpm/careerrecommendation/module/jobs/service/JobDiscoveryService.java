package com.cnpm.careerrecommendation.module.jobs.service;

import com.cnpm.careerrecommendation.common.dto.PageResponse;
import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.policy.JobVisibilityPolicy;
import com.cnpm.careerrecommendation.common.repository.JobPostingRepository;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.module.jobs.dto.JobDetailResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.JobFilterOptionsResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.JobFilterOptionsResponse.CompanyFilterOption;
import com.cnpm.careerrecommendation.module.jobs.dto.JobFilterOptionsResponse.OccupationFilterOption;
import com.cnpm.careerrecommendation.module.jobs.dto.JobSkillDto;
import com.cnpm.careerrecommendation.module.jobs.dto.JobSummaryResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.PublicCompanyDetailDto;
import com.cnpm.careerrecommendation.module.jobs.entity.JobPostingSkill;
import com.cnpm.careerrecommendation.module.jobs.repository.JobDiscoveryRepository;
import com.cnpm.careerrecommendation.module.jobs.repository.JobPostingSkillRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class JobDiscoveryService {

    public static final Set<String> VALID_WORK_MODES = Set.of("REMOTE", "HYBRID", "ONSITE");
    public static final List<String> ORDERED_WORK_MODES = List.of("REMOTE", "HYBRID", "ONSITE");
    public static final Set<String> VALID_EXPERIENCE_LEVELS =
            Set.of("INTERN", "FRESHER", "JUNIOR", "MID", "SENIOR", "LEAD");
    public static final List<String> ORDERED_EXPERIENCE_LEVELS =
            List.of("INTERN", "FRESHER", "JUNIOR", "MID", "SENIOR", "LEAD");

    private final JobDiscoveryRepository discoveryRepository;
    private final JobPostingRepository jobPostingRepository;
    private final JobPostingSkillRepository jobPostingSkillRepository;
    private final JobVisibilityPolicy visibilityPolicy;

    public JobDiscoveryService(JobDiscoveryRepository discoveryRepository,
                               JobPostingRepository jobPostingRepository,
                               JobPostingSkillRepository jobPostingSkillRepository,
                               JobVisibilityPolicy visibilityPolicy) {
        this.discoveryRepository = discoveryRepository;
        this.jobPostingRepository = jobPostingRepository;
        this.jobPostingSkillRepository = jobPostingSkillRepository;
        this.visibilityPolicy = visibilityPolicy;
    }

    public PageResponse<JobSummaryResponse> searchJobs(
            String keyword,
            Long occupationId,
            Long companyId,
            String industry,
            String location,
            String workMode,
            String experienceLevel,
            BigDecimal salaryMin,
            BigDecimal salaryMax,
            String status,
            int page,
            int size) {
        validatePagination(page, size);
        validateOptionalPositiveId(occupationId, "occupationId");
        validateOptionalPositiveId(companyId, "companyId");
        String normalizedWorkMode = normalizeEnumFilter(workMode, VALID_WORK_MODES, "workMode");
        String normalizedExperience = normalizeEnumFilter(experienceLevel, VALID_EXPERIENCE_LEVELS, "experienceLevel");
        validatePublicStatusFilter(status);
        validateSalaryRange(salaryMin, salaryMax);

        LocalDate today = visibilityPolicy.today();
        Page<JobPostingEntity> result = discoveryRepository.searchPublicJobs(
                today,
                clean(keyword),
                occupationId,
                companyId,
                clean(industry),
                clean(location),
                normalizedWorkMode,
                normalizedExperience,
                salaryMin,
                salaryMax,
                PageRequest.of(page, size));

        Map<Long, List<JobSkillDto>> skillsByJobId = loadSkillsByJobId(result.getContent());
        List<JobSummaryResponse> content = result.getContent().stream()
                .map(job -> toSummary(job, skillsByJobId.getOrDefault(job.getId(), List.of())))
                .toList();
        return PageResponse.of(content, result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages());
    }

    public JobFilterOptionsResponse getFilterOptions() {
        List<JobPostingEntity> eligible = jobPostingRepository.findPubliclyEligibleJobs(visibilityPolicy.today());

        Map<Long, OccupationFilterOption> occupationMap = new LinkedHashMap<>();
        Map<Long, CompanyFilterOption> companyMap = new LinkedHashMap<>();
        Set<String> industries = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        Set<String> locations = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);

        for (JobPostingEntity job : eligible) {
            CompanyEntity company = job.getCompany();
            if (company != null) {
                companyMap.putIfAbsent(company.getId(),
                        new CompanyFilterOption(company.getId(), company.getName(), company.getIndustry()));
                if (company.getIndustry() != null && !company.getIndustry().isBlank()) {
                    industries.add(company.getIndustry().trim());
                }
            }
            Occupation occupation = job.getOccupation();
            if (occupation != null) {
                occupationMap.putIfAbsent(occupation.getId(),
                        new OccupationFilterOption(occupation.getId(), occupation.getCode(), occupation.getTitle()));
                if (occupation.getIndustry() != null && !occupation.getIndustry().isBlank()) {
                    industries.add(occupation.getIndustry().trim());
                }
            }
            if (job.getLocation() != null && !job.getLocation().isBlank()) {
                locations.add(job.getLocation().trim());
            }
        }

        List<OccupationFilterOption> occupations = occupationMap.values().stream()
                .sorted(Comparator.comparing(OccupationFilterOption::title, String.CASE_INSENSITIVE_ORDER))
                .toList();

        List<CompanyFilterOption> companies = companyMap.values().stream()
                .sorted(Comparator.comparing(CompanyFilterOption::name, String.CASE_INSENSITIVE_ORDER))
                .toList();

        return new JobFilterOptionsResponse(
                occupations,
                companies,
                List.copyOf(industries),
                List.copyOf(locations),
                ORDERED_WORK_MODES,
                ORDERED_EXPERIENCE_LEVELS);
    }

    public JobDetailResponse getJobDetail(Long id) {
        if (id == null || id <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_JOB_ID",
                    "Mã tin tuyển dụng phải là số nguyên dương.");
        }
        JobPostingEntity job = discoveryRepository.findByIdWithDetails(id)
                .filter(visibilityPolicy::isPubliclyEligible)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "JOB_NOT_AVAILABLE",
                        "Tin tuyển dụng không tồn tại hoặc không còn khả dụng."));

        List<JobSkillDto> skills = jobPostingSkillRepository.findByJobPostingIdWithSkill(job.getId()).stream()
                .map(this::toSkillDto)
                .toList();

        CompanyEntity c = job.getCompany();
        Occupation o = job.getOccupation();
        PublicCompanyDetailDto companyDto = new PublicCompanyDetailDto(
                c.getId(), c.getName(), c.getWebsite(), c.getIndustry(),
                c.getLocation(), c.getDescription(), c.isDemo());

        return new JobDetailResponse(
                job.getId(),
                job.getTitle(),
                o == null ? null : o.getId(),
                o == null ? null : o.getCode(),
                o == null ? null : o.getTitle(),
                job.getLocation(),
                job.getWorkMode(),
                job.getExperienceLevel(),
                job.getSalaryMin(),
                job.getSalaryMax(),
                job.getDescription(),
                job.getRequirements(),
                job.getBenefits(),
                job.getApplicationDeadline(),
                skills,
                companyDto,
                job.isDemo(),
                job.getCreatedAt() == null ? null : job.getCreatedAt().toInstant());
    }

    private void validatePagination(int page, int size) {
        if (page < 0 || size < 1 || size > 50) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PAGINATION",
                    "Tham số phân trang không hợp lệ (page >= 0, 1 <= size <= 50).");
        }
    }

    private void validateOptionalPositiveId(Long id, String name) {
        if (id != null && id <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_JOB_FILTER",
                    name + " phải là số nguyên dương.");
        }
    }

    private String normalizeEnumFilter(String raw, Set<String> allowed, String fieldName) {
        String cleaned = clean(raw);
        if (cleaned == null) {
            return null;
        }
        String upper = cleaned.toUpperCase(Locale.ROOT);
        if (!allowed.contains(upper)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_JOB_FILTER",
                    "Giá trị bộ lọc " + fieldName + " không hợp lệ.");
        }
        return upper;
    }

    private void validatePublicStatusFilter(String status) {
        String cleaned = clean(status);
        if (cleaned == null) {
            return;
        }
        String upper = cleaned.toUpperCase(Locale.ROOT);
        if (!"ACTIVE".equals(upper) && !"OPEN".equals(upper)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_JOB_FILTER",
                    "Tìm kiếm công khai chỉ hỗ trợ tin tuyển dụng đang hoạt động (ACTIVE/OPEN).");
        }
    }

    private void validateSalaryRange(BigDecimal min, BigDecimal max) {
        if ((min != null && min.compareTo(BigDecimal.ZERO) < 0)
                || (max != null && max.compareTo(BigDecimal.ZERO) < 0)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SALARY_RANGE",
                    "Mức lương không được âm.");
        }
        if (min != null && max != null && min.compareTo(max) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SALARY_RANGE",
                    "Mức lương tối thiểu không được lớn hơn mức lương tối đa.");
        }
    }

    private String clean(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private Map<Long, List<JobSkillDto>> loadSkillsByJobId(List<JobPostingEntity> jobs) {
        if (jobs.isEmpty()) {
            return Collections.emptyMap();
        }
        List<Long> ids = jobs.stream().map(JobPostingEntity::getId).toList();
        return jobPostingSkillRepository.findByJobPostingIdInWithSkill(ids).stream()
                .collect(Collectors.groupingBy(
                        jps -> jps.getJobPosting().getId(),
                        Collectors.mapping(this::toSkillDto, Collectors.toList())));
    }

    private JobSummaryResponse toSummary(JobPostingEntity job, List<JobSkillDto> skills) {
        CompanyEntity c = job.getCompany();
        Occupation o = job.getOccupation();
        return new JobSummaryResponse(
                job.getId(),
                job.getTitle(),
                c.getId(),
                c.getName(),
                c.getIndustry(),
                o == null ? null : o.getId(),
                o == null ? null : o.getTitle(),
                job.getLocation(),
                job.getWorkMode(),
                job.getExperienceLevel(),
                job.getSalaryMin(),
                job.getSalaryMax(),
                job.getApplicationDeadline(),
                skills,
                job.isDemo(),
                job.getCreatedAt() == null ? null : job.getCreatedAt().toInstant());
    }

    private JobSkillDto toSkillDto(JobPostingSkill jps) {
        return new JobSkillDto(
                jps.getSkill().getId(),
                jps.getSkill().getCode(),
                jps.getSkill().getName(),
                jps.isRequired());
    }
}
