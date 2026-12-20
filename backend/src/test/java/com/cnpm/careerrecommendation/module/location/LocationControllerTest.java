package com.cnpm.careerrecommendation.module.location;

import com.cnpm.careerrecommendation.common.exception.GlobalExceptionHandler;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.common.security.SecurityErrorHandler;
import com.cnpm.careerrecommendation.config.CorsProperties;
import com.cnpm.careerrecommendation.config.SecurityConfig;
import com.cnpm.careerrecommendation.module.location.controller.LocationController;
import com.cnpm.careerrecommendation.module.location.service.AdministrativeUnitCatalog;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(LocationController.class)
@Import({SecurityConfig.class, CorsProperties.class, SecurityErrorHandler.class, GlobalExceptionHandler.class})
class LocationControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private AdministrativeUnitCatalog catalog;

    @MockBean
    private JwtTokenProvider jwtTokenProvider;

    @MockBean
    private UserRepository userRepository;

    @Test
    @DisplayName("GET /api/v1/locations/provinces returns 200 OK publicly with [{code, name}]")
    void listProvincesPublicAccessOk() throws Exception {
        when(catalog.getProvinces()).thenReturn(List.of(
                new AdministrativeUnitCatalog.ProvinceUnit("01", "Thành phố Hà Nội"),
                new AdministrativeUnitCatalog.ProvinceUnit("79", "Thành phố Hồ Chí Minh")));

        mockMvc.perform(get("/api/v1/locations/provinces")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].code").value("01"))
                .andExpect(jsonPath("$[0].name").value("Thành phố Hà Nội"))
                .andExpect(jsonPath("$[1].code").value("79"))
                .andExpect(jsonPath("$[1].name").value("Thành phố Hồ Chí Minh"));
    }

    @Test
    @DisplayName("GET /api/v1/locations/provinces/{code}/wards returns 200 OK publicly with [{code, name}]")
    void listWardsByProvincePublicAccessOk() throws Exception {
        when(catalog.findWardsByProvince("01")).thenReturn(Optional.of(List.of(
                new AdministrativeUnitCatalog.WardUnit("00004", "Phường Ba Đình", "01"),
                new AdministrativeUnitCatalog.WardUnit("00008", "Phường Ngọc Hà", "01"))));

        mockMvc.perform(get("/api/v1/locations/provinces/01/wards")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].code").value("00004"))
                .andExpect(jsonPath("$[0].name").value("Phường Ba Đình"))
                .andExpect(jsonPath("$[1].code").value("00008"))
                .andExpect(jsonPath("$[1].name").value("Phường Ngọc Hà"));
    }

    @Test
    @DisplayName("GET /api/v1/locations/provinces/{code}/wards returns 404 PROVINCE_NOT_FOUND for unknown province")
    void listWardsUnknownProvinceReturns404() throws Exception {
        when(catalog.findWardsByProvince("99")).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/v1/locations/provinces/99/wards")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("PROVINCE_NOT_FOUND"));
    }

    @Test
    @DisplayName("Non-GET requests to /api/v1/locations/** remain protected")
    void nonGetRequestsRequireAuthentication() throws Exception {
        mockMvc.perform(post("/api/v1/locations/provinces")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());
    }
}
