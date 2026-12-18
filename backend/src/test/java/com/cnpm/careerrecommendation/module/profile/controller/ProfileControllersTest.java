package com.cnpm.careerrecommendation.module.profile.controller;

import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.exception.GlobalExceptionHandler;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.common.security.SecurityErrorHandler;
import com.cnpm.careerrecommendation.config.CorsProperties;
import com.cnpm.careerrecommendation.config.SecurityConfig;
import com.cnpm.careerrecommendation.module.profile.service.ProfileService;
import com.cnpm.careerrecommendation.module.profile.service.SavedOccupationService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({ProfileController.class, SavedOccupationController.class})
@Import({SecurityConfig.class, CorsProperties.class, SecurityErrorHandler.class, GlobalExceptionHandler.class})
class ProfileControllersTest {
    @Autowired MockMvc mvc;
    @MockBean ProfileService profiles;
    @MockBean SavedOccupationService saved;
    @MockBean JwtTokenProvider tokens;
    @MockBean UserRepository users;

    private UsernamePasswordAuthenticationToken candidate() {
        var identity = new AuthenticatedUser(17L, "candidate@test.invalid", Role.ROLE_CANDIDATE);
        return new UsernamePasswordAuthenticationToken(identity, null,
                List.of(new SimpleGrantedAuthority("ROLE_CANDIDATE")));
    }

    @Test
    void profileOperationsUseAuthenticatedUserId() throws Exception {
        mvc.perform(get("/api/v1/profile").with(authentication(candidate())))
                .andExpect(status().isOk());
        mvc.perform(put("/api/v1/profile").with(authentication(candidate()))
                .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk());
        verify(profiles).getProfile(17L);
        verify(profiles).upsertProfile(org.mockito.ArgumentMatchers.eq(17L), any());
    }

    @Test
    void skillOperationsUseAuthenticatedUserId() throws Exception {
        when(profiles.getSkills(17L)).thenReturn(List.of());
        mvc.perform(get("/api/v1/profile/skills").with(authentication(candidate())))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/profile/skills").with(authentication(candidate()))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"skillId\":1,\"proficiencyLevel\":\"ADVANCED\",\"yearsExperience\":1}"))
                .andExpect(status().isCreated());
        mvc.perform(put("/api/v1/profile/skills/5").with(authentication(candidate()))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"proficiencyLevel\":\"ADVANCED\",\"yearsExperience\":1}"))
                .andExpect(status().isOk());
        mvc.perform(delete("/api/v1/profile/skills/5").with(authentication(candidate())))
                .andExpect(status().isNoContent());
        verify(profiles).getSkills(17L);
        verify(profiles).addSkill(org.mockito.ArgumentMatchers.eq(17L), any());
        verify(profiles).updateSkill(org.mockito.ArgumentMatchers.eq(17L), org.mockito.ArgumentMatchers.eq(5L), any());
        verify(profiles).deleteSkill(17L, 5L);
    }

    @Test
    void invalidSkillIdsFailBeforeServiceCall() throws Exception {
        mvc.perform(delete("/api/v1/profile/skills/0").with(authentication(candidate())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_SKILL_REQUEST"));
        mvc.perform(delete("/api/v1/profile/skills/nope").with(authentication(candidate())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_SKILL_REQUEST"));
        verify(profiles, never()).deleteSkill(any(), any());
    }

    @Test
    void savedOccupationsUseAuthenticatedUserIdAndRejectBodies() throws Exception {
        when(saved.list(17L)).thenReturn(List.of());
        mvc.perform(get("/api/v1/profile/saved-occupations").with(authentication(candidate())))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/profile/saved-occupations/3").with(authentication(candidate())))
                .andExpect(status().isOk());
        mvc.perform(delete("/api/v1/profile/saved-occupations/3").with(authentication(candidate())))
                .andExpect(status().isNoContent());
        verify(saved).list(17L);
        verify(saved).save(17L, 3L);
        verify(saved).delete(17L, 3L);

        mvc.perform(post("/api/v1/profile/saved-occupations/4")
                .with(authentication(candidate())).content("unexpected"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_SAVED_OCCUPATION_REQUEST"));
        verify(saved, never()).save(17L, 4L);
    }

    @Test
    void anonymousAndAdminCannotReadCandidateProfile() throws Exception {
        mvc.perform(get("/api/v1/profile")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/profile/saved-occupations"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void adminCannotReadCandidateProfile() throws Exception {
        mvc.perform(get("/api/v1/profile")).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/profile/saved-occupations"))
                .andExpect(status().isForbidden());
    }
}
