package com.cnpm.careerrecommendation.module.jobs.controller;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.exception.GlobalExceptionHandler;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.common.security.SecurityErrorHandler;
import com.cnpm.careerrecommendation.config.CorsProperties;
import com.cnpm.careerrecommendation.config.SecurityConfig;
import com.cnpm.careerrecommendation.module.jobs.dto.SavedJobResponse;
import com.cnpm.careerrecommendation.module.jobs.service.SavedJobService;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@WebMvcTest(SavedJobController.class)
@Import({SecurityConfig.class, CorsProperties.class, SecurityErrorHandler.class, GlobalExceptionHandler.class})
class SavedJobControllerTest {

    @Autowired private MockMvc mockMvc;
    @MockBean private SavedJobService savedJobService;
    @MockBean private JwtTokenProvider jwtTokenProvider;
    @MockBean private UserRepository userRepository;

    private RequestPostProcessor asUser(long id, Role role) {
        return SecurityMockMvcRequestPostProcessors.authentication(
                new UsernamePasswordAuthenticationToken(
                        new AuthenticatedUser(id, "u" + id + "@example.com", role),
                        null,
                        List.of(new SimpleGrantedAuthority(role.name()))));
    }

    @Test
    void enforcesAuthenticationAndCandidateRole() throws Exception {
        mockMvc.perform(get("/api/v1/profile/saved-jobs")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/profile/saved-jobs").with(asUser(1L, Role.ROLE_ADMIN)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/profile/saved-jobs/10").with(asUser(1L, Role.ROLE_ADMIN)))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/v1/profile/saved-jobs/10").with(asUser(1L, Role.ROLE_ADMIN)))
                .andExpect(status().isForbidden());
    }

    @Test
    void listOmitsSensitiveFieldsWhenJobUnavailable() throws Exception {
        when(savedJobService.list(5L)).thenReturn(List.of(
                SavedJobResponse.redacted(123L, Instant.parse("2026-12-20T08:00:00Z"))));

        mockMvc.perform(get("/api/v1/profile/saved-jobs").with(asUser(5L, Role.ROLE_CANDIDATE)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].jobId").value(123))
                .andExpect(jsonPath("$[0].available").value(false))
                .andExpect(jsonPath("$[0].savedAt").value("2026-12-20T08:00:00Z"))
                .andExpect(jsonPath("$[0].title").doesNotExist())
                .andExpect(jsonPath("$[0].companyName").doesNotExist())
                .andExpect(jsonPath("$[0].location").doesNotExist())
                .andExpect(jsonPath("$[0].salaryMin").doesNotExist())
                .andExpect(jsonPath("$[0].salaryMax").doesNotExist());
    }

    @Test
    void rejectsMalformedJobIdAndNonEmptyBody() throws Exception {
        mockMvc.perform(post("/api/v1/profile/saved-jobs/abc").with(asUser(5L, Role.ROLE_CANDIDATE)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_JOB_ID"));

        mockMvc.perform(delete("/api/v1/profile/saved-jobs/abc").with(asUser(5L, Role.ROLE_CANDIDATE)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_JOB_ID"));

        mockMvc.perform(post("/api/v1/profile/saved-jobs/10")
                        .with(asUser(5L, Role.ROLE_CANDIDATE))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userId\":999}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_SAVED_JOB_REQUEST"));
    }

    @Test
    void deleteReturns204Idempotently() throws Exception {
        mockMvc.perform(delete("/api/v1/profile/saved-jobs/10").with(asUser(5L, Role.ROLE_CANDIDATE)))
                .andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/v1/profile/saved-jobs/10").with(asUser(5L, Role.ROLE_CANDIDATE)))
                .andExpect(status().isNoContent());
        verify(savedJobService, org.mockito.Mockito.times(2)).delete(5L, 10L);
    }
}
