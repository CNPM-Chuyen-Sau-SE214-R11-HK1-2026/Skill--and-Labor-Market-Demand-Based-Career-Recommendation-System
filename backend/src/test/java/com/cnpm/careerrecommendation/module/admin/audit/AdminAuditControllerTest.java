package com.cnpm.careerrecommendation.module.admin.audit;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import com.cnpm.careerrecommendation.common.dto.PageResponse;
import com.cnpm.careerrecommendation.common.exception.GlobalExceptionHandler;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.common.security.SecurityErrorHandler;
import com.cnpm.careerrecommendation.config.CorsProperties;
import com.cnpm.careerrecommendation.config.SecurityConfig;
import com.cnpm.careerrecommendation.module.admin.insights.AdminReadParameterAdvice;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AdminAuditController.class)
@Import({SecurityConfig.class,CorsProperties.class,SecurityErrorHandler.class,GlobalExceptionHandler.class,AdminReadParameterAdvice.class})
class AdminAuditControllerTest {
    @Autowired MockMvc mvc;
    @MockBean AdminAuditService service;
    @MockBean JwtTokenProvider jwt;
    @MockBean UserRepository users;
    @Test void anonymousDenied() throws Exception { mvc.perform(get("/api/v1/admin/audit-events")).andExpect(status().isUnauthorized()); }
    @Test @WithMockUser(roles="CANDIDATE") void candidateDenied() throws Exception { mvc.perform(get("/api/v1/admin/audit-events")).andExpect(status().isForbidden()); }
    @Test @WithMockUser(roles="ADMIN") void adminCanFilterAndPage() throws Exception {
        when(service.search(eq("USER_ROLE_CHANGED"),eq("admin"),eq("USER"),eq("7"),any(),any(),eq("SUCCESS"),eq(0),eq(20)))
                .thenReturn(PageResponse.of(List.of(),0,20,0,0));
        mvc.perform(get("/api/v1/admin/audit-events").param("action","USER_ROLE_CHANGED").param("actor","admin")
                .param("targetType","USER").param("targetId","7").param("outcome","SUCCESS").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk());
    }

    @Test @WithMockUser(roles="ADMIN") void invalidDateAndPageParametersAreBadRequest() throws Exception {
        mvc.perform(get("/api/v1/admin/audit-events").param("from", "invalid"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/admin/audit-events").param("page", "abc"))
                .andExpect(status().isBadRequest());
    }
}
