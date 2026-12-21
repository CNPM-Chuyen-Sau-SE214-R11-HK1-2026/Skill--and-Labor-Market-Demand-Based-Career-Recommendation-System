package com.cnpm.careerrecommendation.module.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.module.auth.dto.ChangePasswordRequest;
import com.cnpm.careerrecommendation.module.auth.service.AuthService;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class ChangePasswordServiceTest {

    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder passwords = new BCryptPasswordEncoder(4);
    private AuthService service;
    private User user;
    private final AuthenticatedUser identity = new AuthenticatedUser(7L, "a@example.test", Role.ROLE_CANDIDATE);

    @BeforeEach
    void setUp() {
        service = new AuthService(users, passwords, mock(AuthenticationManager.class), mock(JwtTokenProvider.class));
        user = new User("a@example.test", passwords.encode("OldPassword1"), "Nguyen Van A", Role.ROLE_CANDIDATE);
        user.setId(7L);
        when(users.findById(7L)).thenReturn(Optional.of(user));
    }

    @Test
    void changesHashAndInvalidatesExistingTokens() {
        int before = user.getSessionVersion();

        service.changePassword(identity, new ChangePasswordRequest("OldPassword1", "NewPassword2"));

        assertThat(passwords.matches("NewPassword2", user.getPasswordHash())).isTrue();
        assertThat(user.getSessionVersion()).isEqualTo(before + 1);
        verify(users).save(user);
    }

    @Test
    void rejectsWrongCurrentPassword() {
        String hash = user.getPasswordHash();

        assertThatThrownBy(() -> service.changePassword(identity, new ChangePasswordRequest("Wrong-pass", "NewPassword2")))
                .isInstanceOf(ApiException.class)
                .hasFieldOrPropertyWithValue("errorCode", "INVALID_CURRENT_PASSWORD");
        assertThat(user.getPasswordHash()).isEqualTo(hash);
        verify(users, never()).save(any());
    }

    @Test
    void rejectsNewPasswordEqualToCurrent() {
        assertThatThrownBy(() -> service.changePassword(identity, new ChangePasswordRequest("OldPassword1", "OldPassword1")))
                .isInstanceOf(ApiException.class)
                .hasFieldOrPropertyWithValue("errorCode", "PASSWORD_UNCHANGED");
        verify(users, never()).save(any());
    }

    @Test
    void rejectsInactiveOrMissingUser() {
        user.setActive(false);

        assertThatThrownBy(() -> service.changePassword(identity, new ChangePasswordRequest("OldPassword1", "NewPassword2")))
                .isInstanceOf(BadCredentialsException.class);
        assertThatThrownBy(() -> service.changePassword(null, new ChangePasswordRequest("OldPassword1", "NewPassword2")))
                .isInstanceOf(BadCredentialsException.class);
    }
}
