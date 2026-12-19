package com.cnpm.careerrecommendation.module.admin.insights;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

class AdminReadParameterAdviceTest {
    @Test
    void invalidReadParameterMapsToVietnameseBadRequestResponse() {
        HttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/admin/lmi/records");

        var response = new AdminReadParameterAdvice().invalidParameter(request);

        assertEquals(400, response.status());
        assertEquals("INVALID_ADMIN_FILTER", response.error());
        assertEquals("/api/v1/admin/lmi/records", response.path());
        assertTrue(response.errors().isEmpty());
    }
}
