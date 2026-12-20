package com.cnpm.careerrecommendation.module.jobs.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cnpm.careerrecommendation.common.dto.PageResponse;
import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.exception.GlobalExceptionHandler;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.common.security.SecurityErrorHandler;
import com.cnpm.careerrecommendation.config.CorsProperties;
import com.cnpm.careerrecommendation.config.SecurityConfig;
import com.cnpm.careerrecommendation.module.jobs.dto.JobDetailResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.JobFilterOptionsResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.JobRecommendationListResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.JobRecommendationStatus;
import com.cnpm.careerrecommendation.module.jobs.dto.JobSummaryResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.PublicCompanyDetailDto;
import com.cnpm.careerrecommendation.module.jobs.service.JobDiscoveryService;
import com.cnpm.careerrecommendation.module.jobs.service.JobRecommendationService;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(JobController.class)
@Import({SecurityConfig.class, CorsProperties.class, SecurityErrorHandler.class, GlobalExceptionHandler.class})
class JobControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private JobDiscoveryService discoveryService;

    @MockBean
    private JobRecommendationService recommendationService;

    @MockBean
    private JwtTokenProvider jwtTokenProvider;

    @MockBean
    private UserRepository userRepository;

    @Test
    void publicSearchAndFiltersAccessibleToGuests() throws Exception {
        JobSummaryResponse summary = new JobSummaryResponse(
                10L, "Backend Engineer", 1L, "KMS", "IT", 2L, "Backend",
                "TP. Hồ Chí Minh", "REMOTE", "MID",
                new BigDecimal("20000000"), new BigDecimal("35000000"),
                LocalDate.of(2027, 12, 31), List.of(), true, Instant.parse("2026-12-20T00:00:00Z"));
        when(discoveryService.searchJobs(
                any(), any(), any(), any(), any(), any(), any(), any(), any(), any(), anyInt(), anyInt()))
                .thenReturn(PageResponse.of(List.of(summary), 0, 12, 1, 1));
        when(discoveryService.getFilterOptions())
                .thenReturn(new JobFilterOptionsResponse(
                        List.of(new JobFilterOptionsResponse.OccupationFilterOption(2L, "SOC-15-1254", "Backend")),
                        List.of(new JobFilterOptionsResponse.CompanyFilterOption(1L, "KMS", "IT")),
                        List.of("IT"), List.of("TP. Hồ Chí Minh"),
                        List.of("REMOTE", "HYBRID", "ONSITE"),
                        List.of("INTERN", "FRESHER", "JUNIOR", "MID", "SENIOR", "LEAD")));

        mockMvc.perform(get("/api/v1/jobs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].title").value("Backend Engineer"))
                .andExpect(jsonPath("$.totalElements").value(1));

        mockMvc.perform(get("/api/v1/jobs/filters"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.occupations[0].title").value("Backend"))
                .andExpect(jsonPath("$.companies[0].name").value("KMS"))
                .andExpect(jsonPath("$.industries[0]").value("IT"));
    }

    @Test
    void publicJobDetailOmitsInternalFields() throws Exception {
        JobDetailResponse detail = new JobDetailResponse(
                10L, "Backend Engineer", 2L, "SOC-15-1254", "Backend",
                "TP. Hồ Chí Minh", "REMOTE", "MID",
                new BigDecimal("20000000"), new BigDecimal("35000000"),
                "Desc", "Req", "Benefits", LocalDate.of(2027, 12, 31),
                List.of(),
                new PublicCompanyDetailDto(1L, "KMS", "https://kms.example", "IT", "HCM", "Bio", true),
                true, Instant.parse("2026-12-20T00:00:00Z"));
        when(discoveryService.getJobDetail(10L)).thenReturn(detail);

        mockMvc.perform(get("/api/v1/jobs/10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.company.name").value("KMS"))
                .andExpect(jsonPath("$.company.taxCode").doesNotExist())
                .andExpect(jsonPath("$.company.contactEmail").doesNotExist())
                .andExpect(jsonPath("$.moderationStatus").doesNotExist());
    }

    @Test
    void malformedJobIdReturns400InvalidJobIdForGuest() throws Exception {
        mockMvc.perform(get("/api/v1/jobs/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_JOB_ID"));

        when(discoveryService.getJobDetail(0L))
                .thenThrow(new ApiException(HttpStatus.BAD_REQUEST, "INVALID_JOB_ID", "Invalid"));
        mockMvc.perform(get("/api/v1/jobs/0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_JOB_ID"));
    }

    @Test
    @WithMockUser(roles = "CANDIDATE")
    void malformedJobIdAndFilterReturn400ForCandidate() throws Exception {
        mockMvc.perform(get("/api/v1/jobs/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_JOB_ID"));

        mockMvc.perform(get("/api/v1/jobs").param("salaryMin", "not-a-number"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_JOB_FILTER"));
    }

    @Test
    void recommendedJobsEnforcesCandidateRole() throws Exception {
        mockMvc.perform(get("/api/v1/jobs/recommended"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/jobs/recommended")
                        .with(SecurityMockMvcRequestPostProcessors.authentication(
                                new UsernamePasswordAuthenticationToken(
                                        new AuthenticatedUser(9L, "admin@example.com", Role.ROLE_ADMIN),
                                        null,
                                        List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))))))
                .andExpect(status().isForbidden());

        when(recommendationService.recommendJobs(5L, 10, null))
                .thenReturn(new JobRecommendationListResponse(
                        JobRecommendationStatus.NO_MATCH, "No matches", List.of()));
        mockMvc.perform(get("/api/v1/jobs/recommended")
                        .with(SecurityMockMvcRequestPostProcessors.authentication(
                                new UsernamePasswordAuthenticationToken(
                                        new AuthenticatedUser(5L, "cand@example.com", Role.ROLE_CANDIDATE),
                                        null,
                                        List.of(new SimpleGrantedAuthority("ROLE_CANDIDATE"))))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("NO_MATCH"))
                .andExpect(jsonPath("$.items").isArray());
    }
}
