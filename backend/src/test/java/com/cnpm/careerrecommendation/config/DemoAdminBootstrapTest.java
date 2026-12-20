package com.cnpm.careerrecommendation.config;

import java.util.Optional;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class DemoAdminBootstrapTest {
    private final MockEnvironment environment = new MockEnvironment();
    private final JdbcTemplate database = mock(JdbcTemplate.class);
    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder passwords = mock(PasswordEncoder.class);
    private final DemoAdminBootstrap bootstrap = new DemoAdminBootstrap(environment, database, users, passwords);

    @Test
    void productionDoesNotTouchDatabaseAndRejectsDemoPassword() {
        environment.setActiveProfiles("prod");
        bootstrap.run(null);
        environment.setProperty("careerrec.demo.password", "fixture");
        assertThrows(IllegalStateException.class, () -> bootstrap.run(null));
        verifyNoInteractions(database, users, passwords);
    }

    @Test
    void refusesToSeedNonDemoDatabase() {
        environment.setActiveProfiles("local-demo");
        environment.setProperty("careerrec.demo.password", "fixture");
        when(database.queryForObject("select current_database()", String.class)).thenReturn("career_recommendation_db");
        assertThrows(IllegalStateException.class, () -> bootstrap.run(null));
        verifyNoInteractions(users, passwords);
    }

    @Test
    void existingValidAccountRemainsUnchangedAndLockedAccountIsRejected() {
        String email = "admin.demo@example.com";
        environment.setActiveProfiles("local-demo");
        environment.setProperty("careerrec.demo.password", "fixture");
        when(database.queryForObject("select current_database()", String.class)).thenReturn("careerrec_local_demo");
        User existing = new User(email, "existing-hash", "Demo", User.ROLE_ADMIN);
        when(users.findByEmailIgnoreCase(email)).thenReturn(Optional.of(existing));
        when(passwords.matches("fixture", "existing-hash")).thenReturn(true);
        bootstrap.run(null);
        bootstrap.run(null);
        existing.setActive(false);
        assertThrows(IllegalStateException.class, () -> bootstrap.run(null));
        verify(database, times(3)).queryForObject("select current_database()", String.class);
        verifyNoMoreInteractions(database);
        verify(passwords, never()).encode(any());
    }
}
