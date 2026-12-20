package com.cnpm.careerrecommendation.config;

import java.util.Arrays;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
class DemoAdminBootstrap implements ApplicationRunner {
    private static final String EMAIL = "admin.demo@example.com";
    private static final String PROFILE = "local-demo";
    private final Environment environment;
    private final JdbcTemplate database;
    private final UserRepository users;
    private final PasswordEncoder passwords;

    DemoAdminBootstrap(Environment environment, JdbcTemplate database, UserRepository users,
                       PasswordEncoder passwords) {
        this.environment = environment;
        this.database = database;
        this.users = users;
        this.passwords = passwords;
    }

    @Override
    public void run(ApplicationArguments arguments) {
        String[] profiles = environment.getActiveProfiles();
        boolean demo = Arrays.asList(profiles).contains(PROFILE);
        String password = environment.getProperty("careerrec.demo.password", "");
        if (!demo && password.isEmpty()) {
            return;
        }
        if (profiles.length != 1 || !demo || password.isBlank()) {
            throw new IllegalStateException("Cấu hình tài khoản demo chỉ được dùng với profile local-demo độc lập.");
        }
        if (!"careerrec_local_demo".equals(database.queryForObject("select current_database()", String.class))) {
            throw new IllegalStateException("Profile local-demo yêu cầu cơ sở dữ liệu careerrec_local_demo.");
        }
        if (users.findByEmailIgnoreCase(EMAIL).isEmpty()) {
            database.update("""
                    insert into users(email, password_hash, full_name, role, is_active)
                    values (?, ?, ?, 'ROLE_ADMIN', true)
                    on conflict do nothing
                    """, EMAIL, passwords.encode(password), "Quản trị viên demo");
        }
        if (users.findByEmailIgnoreCase(EMAIL).filter(user -> user.isActive() && user.isVerified()
                && user.getRole() == User.ROLE_ADMIN
                && passwords.matches(password, user.getPasswordHash())).isEmpty()) {
            throw new IllegalStateException("Tài khoản admin.demo@example.com đang xung đột. "
                    + "Giữ nguyên dữ liệu và khởi động với một dự án Compose demo mới.");
        }
    }
}
