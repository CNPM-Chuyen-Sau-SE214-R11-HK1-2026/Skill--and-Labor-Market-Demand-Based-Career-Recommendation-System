package com.cnpm.careerrecommendation.module.jobs.controller;

import com.cnpm.careerrecommendation.common.dto.ErrorResponse;
import com.cnpm.careerrecommendation.common.dto.PageResponse;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.module.jobs.dto.JobDetailResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.JobFilterOptionsResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.JobRecommendationListResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.JobSummaryResponse;
import com.cnpm.careerrecommendation.module.jobs.service.JobDiscoveryService;
import com.cnpm.careerrecommendation.module.jobs.service.JobRecommendationService;
import jakarta.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@RequestMapping("/api/v1/jobs")
public class JobController {

    private final JobDiscoveryService discoveryService;
    private final JobRecommendationService recommendationService;

    public JobController(JobDiscoveryService discoveryService,
                         JobRecommendationService recommendationService) {
        this.discoveryService = discoveryService;
        this.recommendationService = recommendationService;
    }

    @GetMapping
    public PageResponse<JobSummaryResponse> searchJobs(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long occupationId,
            @RequestParam(required = false) Long companyId,
            @RequestParam(required = false) String industry,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) String workMode,
            @RequestParam(required = false) String experienceLevel,
            @RequestParam(required = false) BigDecimal salaryMin,
            @RequestParam(required = false) BigDecimal salaryMax,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        return discoveryService.searchJobs(
                keyword, occupationId, companyId, industry, location,
                workMode, experienceLevel, salaryMin, salaryMax, status, page, size);
    }

    @GetMapping("/filters")
    public JobFilterOptionsResponse getFilterOptions() {
        return discoveryService.getFilterOptions();
    }

    @GetMapping("/recommended")
    @PreAuthorize("hasRole('CANDIDATE')")
    public JobRecommendationListResponse getRecommendedJobs(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(defaultValue = "10") int limit,
            @RequestParam(required = false) Long targetOccupationId) {
        return recommendationService.recommendJobs(currentUser.userId(), limit, targetOccupationId);
    }

    @GetMapping("/{id}")
    public JobDetailResponse getJobDetail(@PathVariable Long id) {
        return discoveryService.getJobDetail(id);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<ErrorResponse> handleTypeMismatch(
            MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        boolean isJobId = "id".equals(ex.getName());
        String code = isJobId ? "INVALID_JOB_ID" : "INVALID_JOB_FILTER";
        String message = isJobId
                ? "Mã tin tuyển dụng phải là số nguyên dương."
                : "Tham số truy vấn không đúng định dạng: " + ex.getName();
        return ResponseEntity.badRequest().body(new ErrorResponse(
                Instant.now(), 400, code, message, request.getRequestURI(), List.of()));
    }
}
