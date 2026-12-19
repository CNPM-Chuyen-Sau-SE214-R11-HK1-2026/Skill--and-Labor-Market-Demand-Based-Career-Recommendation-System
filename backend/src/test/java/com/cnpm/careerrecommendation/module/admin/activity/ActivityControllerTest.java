package com.cnpm.careerrecommendation.module.admin.activity;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.common.security.SecurityErrorHandler;
import com.cnpm.careerrecommendation.config.CorsProperties;
import com.cnpm.careerrecommendation.config.SecurityConfig;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(ActivityController.class)
@Import({SecurityConfig.class, CorsProperties.class, SecurityErrorHandler.class})
class ActivityControllerTest {
    @Autowired MockMvc mvc;
    @MockBean ActivityService service;
    @MockBean JwtTokenProvider jwt;
    @MockBean UserRepository users;

    @Test void anonymousCannotReadSummary() throws Exception {
        mvc.perform(get("/api/v1/activity/admin-summary")).andExpect(status().isUnauthorized());
    }

    @Test @WithMockUser(roles = "CANDIDATE") void candidateCannotReadSummary() throws Exception {
        mvc.perform(get("/api/v1/activity/admin-summary")).andExpect(status().isForbidden());
    }

    @Test @WithMockUser(roles = "ADMIN") void adminCanReadSummary() throws Exception {
        when(service.summary()).thenReturn(Map.of("activeUsers", 1, "windowMinutes", 5));
        mvc.perform(get("/api/v1/activity/admin-summary")).andExpect(status().isOk());
    }
}
