package com.cnpm.careerrecommendation.common.security;

import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import java.util.Optional;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.CannotCreateTransactionException;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {
    private static final String PATH = "/api/v1/profile/saved-occupations";
    @Mock JwtTokenProvider tokens;
    @Mock UserRepository users;
    @Mock FilterChain chain;
    private final ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();
    JwtAuthenticationFilter filter;
    MockHttpServletRequest request;
    MockHttpServletResponse response;

    @BeforeEach
    void setup() {
        SecurityContextHolder.clearContext();
        filter = new JwtAuthenticationFilter(tokens, users, new SecurityErrorHandler(mapper));
        request = new MockHttpServletRequest("GET", PATH);
        request.addHeader("Authorization", "Bearer test-signed-token");
        response = new MockHttpServletResponse();
    }

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    static Stream<RuntimeException> databaseFailures() {
        return Stream.of(new DataAccessResourceFailureException("private SQL/password marker"),
                new CannotCreateTransactionException("private JDBC marker"));
    }

    @ParameterizedTest
    @MethodSource("databaseFailures")
    void databaseFailureReturnsSafe503AtOriginalPathAndStopsChain(RuntimeException failure) throws Exception {
        identity();
        SecurityContextHolder.getContext().setAuthentication(mock(org.springframework.security.core.Authentication.class));
        when(users.findById(10L)).thenThrow(failure);
        filter.doFilter(request, response, chain);
        assertThat(response.getStatus()).isEqualTo(503);
        assertThat(response.getContentType()).startsWith("application/json");
        var body = mapper.readTree(response.getContentAsString());
        assertThat(body.path("status").asInt()).isEqualTo(503);
        assertThat(body.path("error").asText()).isEqualTo("Service Unavailable");
        assertThat(body.path("path").asText()).isEqualTo(PATH);
        assertThat(body.path("timestamp").asText()).isNotBlank();
        assertThat(body.path("errors").isEmpty()).isTrue();
        assertThat(response.getHeader("WWW-Authenticate")).isNull();
        assertThat(response.getContentAsString()).doesNotContain("private", "SQL", "JDBC", "password");
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verifyNoInteractions(chain);
    }

    @Test
    void invalidTokenStillReturns401WithoutReadingDatabase() throws Exception {
        when(tokens.parseToken("test-signed-token")).thenThrow(new BadCredentialsException("invalid"));
        filter.doFilter(request, response, chain);
        assertThat(response.getStatus()).isEqualTo(401);
        assertThat(response.getHeader("WWW-Authenticate")).isEqualTo("Bearer");
        verifyNoInteractions(users, chain);
    }

    @Test
    void validIdentityContinuesWithDatabaseRole() throws Exception {
        validUser();
        filter.doFilter(request, response, chain);
        assertThat(SecurityContextHolder.getContext().getAuthentication().getAuthorities())
                .extracting("authority").containsExactly("ROLE_CANDIDATE");
        verify(chain).doFilter(request, response);
    }

    @Test
    void downstreamFailureIsNotReclassifiedAsAuthenticationOrDatabaseFailure() throws Exception {
        validUser();
        ServletException original = new ServletException("downstream failure");
        doThrow(original).when(chain).doFilter(request, response);
        assertThatThrownBy(() -> filter.doFilter(request, response, chain)).isSameAs(original);
        assertThat(response.isCommitted()).isFalse();
    }

    private void identity() {
        when(tokens.parseToken("test-signed-token"))
                .thenReturn(new AuthenticatedUser(10L, "fixture@test.invalid", Role.ROLE_CANDIDATE));
    }

    private void validUser() {
        identity();
        User user = User.candidate("fixture@test.invalid", "unused-hash", "Fixture", null);
        user.setId(10L);
        when(users.findById(10L)).thenReturn(Optional.of(user));
    }
}
