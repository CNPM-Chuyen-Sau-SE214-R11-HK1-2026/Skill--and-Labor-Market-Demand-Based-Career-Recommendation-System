package com.cnpm.careerrecommendation.module.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.Statement;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/**
 * Integration tests verifying V14 candidate profile preferences migration safety:
 * 1) Clean upgrade from V11 to V14 preserves existing profile data and applies VND/MONTH defaults.
 * 2) Non-destructive repair of databases that previously ran this migration as V8 on an earlier branch.
 * 3) Non-destructive repair of databases that previously ran this migration as V12 on an earlier PR revision.
 */
class ProfilePreferencesMigrationPostgresIT {

    private static final String V14_RESOURCE = "db/migration/V14__candidate_profile_preferences.sql";
    private static final String MIGRATION_DESCRIPTION = "candidate profile preferences";

    @Test
    void upgradesFromV11ToV14PreservingExistingDataAndApplyingDefaults() {
        String url = ciUrl();
        String user = requiredEnv("AUTH_TEST_DATABASE_USER");
        String password = requiredEnv("AUTH_TEST_DATABASE_PASSWORD");
        String schema = "mig_v14_" + UUID.randomUUID().toString().replace("-", "");

        DriverManagerDataSource dataSource =
                new DriverManagerDataSource(url + "?currentSchema=" + schema, user, password);
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        try {
            Flyway.configure().dataSource(url, user, password).schemas(schema).target("11").load().migrate();

            Long userId = jdbc.queryForObject(
                    """
                    INSERT INTO users(email, password_hash, full_name, role)
                    VALUES (?, 'unused-test-hash', 'Upgrade Candidate', 'ROLE_CANDIDATE')
                    RETURNING id
                    """,
                    Long.class,
                    "mig-v11-" + UUID.randomUUID() + "@test.invalid");

            Long profileId = jdbc.queryForObject(
                    """
                    INSERT INTO candidate_profiles(
                        user_id, headline, years_of_experience, target_industry,
                        preferred_location, preferred_work_mode, expected_salary_min, expected_salary_max)
                    VALUES (?, 'Backend Engineer', 3.0, 'Công nghệ Thông tin',
                        'Thành phố Hồ Chí Minh', 'HYBRID', 20000000.00, 35000000.00)
                    RETURNING id
                    """,
                    Long.class,
                    userId);

            Flyway v14 = Flyway.configure().dataSource(url, user, password).schemas(schema).target("14").load();
            assertThat(v14.migrate().migrationsExecuted).isGreaterThanOrEqualTo(1);
            v14.validate();

            assertCoreMigrationsSucceeded(jdbc);

            Map<String, Object> row = jdbc.queryForMap(
                    """
                    SELECT headline, target_industry, preferred_location,
                           expected_salary_min, expected_salary_max,
                           salary_currency, salary_period, preferred_province_code
                    FROM candidate_profiles
                    WHERE id = ?
                    """,
                    profileId);

            assertThat(row.get("headline")).isEqualTo("Backend Engineer");
            assertThat(row.get("target_industry")).isEqualTo("Công nghệ Thông tin");
            assertThat(row.get("preferred_location")).isEqualTo("Thành phố Hồ Chí Minh");
            assertThat((BigDecimal) row.get("expected_salary_min")).isEqualByComparingTo("20000000.00");
            assertThat((BigDecimal) row.get("expected_salary_max")).isEqualByComparingTo("35000000.00");
            assertThat(row.get("salary_currency")).isEqualTo("VND");
            assertThat(row.get("salary_period")).isEqualTo("MONTH");
            assertThat(row.get("preferred_province_code")).isNull();

            List<String> constraintNames = jdbc.queryForList(
                    """
                    SELECT conname
                    FROM pg_constraint
                    WHERE conrelid = 'candidate_profiles'::regclass
                      AND conname IN (
                          'chk_candidate_profiles_salary_currency',
                          'chk_candidate_profiles_salary_period')
                    ORDER BY conname
                    """,
                    String.class);
            assertThat(constraintNames).containsExactly(
                    "chk_candidate_profiles_salary_currency",
                    "chk_candidate_profiles_salary_period");
        } finally {
            dropSchema(url, user, password, schema);
        }
    }

    @Test
    void repairsDatabaseThatPreviouslyAppliedOldV8WithoutDataLoss() throws Exception {
        String url = ciUrl();
        String user = requiredEnv("AUTH_TEST_DATABASE_USER");
        String password = requiredEnv("AUTH_TEST_DATABASE_PASSWORD");
        String schema = "mig_v8fix_" + UUID.randomUUID().toString().replace("-", "");

        DriverManagerDataSource dataSource =
                new DriverManagerDataSource(url + "?currentSchema=" + schema, user, password);
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        try {
            // 1. Migrate up to V7.
            Flyway.configure().dataSource(url, user, password).schemas(schema).target("7").load().migrate();

            // 2. Simulate a database that applied candidate profile preferences as V8.
            executeMigrationSql(dataSource);
            SeededPreferences seeded = seedCandidatePreferences(jdbc, "mig-v8");
            insertSyntheticHistoryRow(jdbc, "8", "V8__candidate_profile_preferences.sql");

            // 3. Apply the documented non-destructive repair command.
            int deleted = jdbc.update(
                    "DELETE FROM flyway_schema_history WHERE version = '8' AND description = ?",
                    MIGRATION_DESCRIPTION);
            assertThat(deleted).isEqualTo(1);

            // 4. Run full Flyway migration (V8 through V14, tolerant of optional V12/V13).
            Flyway full = Flyway.configure().dataSource(url, user, password).schemas(schema).load();
            assertThat(full.migrate().migrationsExecuted).isGreaterThanOrEqualTo(5);
            full.validate();

            // 5. Verify V8-V11 and V14 succeeded with no failures and all candidate preference data remains intact.
            assertCoreMigrationsSucceeded(jdbc);
            assertLegacyHistoryRowAbsent(jdbc, "8");
            assertCandidatePreferencesIntact(jdbc, seeded);
        } finally {
            dropSchema(url, user, password, schema);
        }
    }

    @Test
    void repairsDatabaseThatPreviouslyAppliedOldV12WithoutDataLoss() throws Exception {
        String url = ciUrl();
        String user = requiredEnv("AUTH_TEST_DATABASE_USER");
        String password = requiredEnv("AUTH_TEST_DATABASE_PASSWORD");
        String schema = "mig_v12fix_" + UUID.randomUUID().toString().replace("-", "");

        DriverManagerDataSource dataSource =
                new DriverManagerDataSource(url + "?currentSchema=" + schema, user, password);
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        try {
            // 1. Migrate up to V11.
            Flyway.configure().dataSource(url, user, password).schemas(schema).target("11").load().migrate();

            // 2. Simulate a database that applied candidate profile preferences as V12 on an earlier revision.
            executeMigrationSql(dataSource);
            SeededPreferences seeded = seedCandidatePreferences(jdbc, "mig-v12");
            insertSyntheticHistoryRow(jdbc, "12", "V12__candidate_profile_preferences.sql");

            // 3. Delete only the old V12 row matching both version and description.
            int deleted = jdbc.update(
                    "DELETE FROM flyway_schema_history WHERE version = '12' AND description = ?",
                    MIGRATION_DESCRIPTION);
            assertThat(deleted).isEqualTo(1);

            // 4. Run full Flyway migration (V14 on this branch, or V12-V14 when merged with PR #42).
            Flyway full = Flyway.configure().dataSource(url, user, password).schemas(schema).load();
            assertThat(full.migrate().migrationsExecuted).isGreaterThanOrEqualTo(1);
            full.validate();

            // 5. Verify V14 succeeded with no failures and all candidate preference data remains intact.
            assertCoreMigrationsSucceeded(jdbc);
            assertLegacyHistoryRowAbsent(jdbc, "12");
            assertCandidatePreferencesIntact(jdbc, seeded);
        } finally {
            dropSchema(url, user, password, schema);
        }
    }

    private static void executeMigrationSql(DriverManagerDataSource dataSource) throws Exception {
        String sql = new ClassPathResource(V14_RESOURCE).getContentAsString(StandardCharsets.UTF_8);
        try (Connection connection = dataSource.getConnection();
             Statement statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    private static SeededPreferences seedCandidatePreferences(JdbcTemplate jdbc, String emailPrefix) {
        Long userId = jdbc.queryForObject(
                """
                INSERT INTO users(email, password_hash, full_name, role)
                VALUES (?, 'unused-test-hash', 'Legacy Candidate', 'ROLE_CANDIDATE')
                RETURNING id
                """,
                Long.class,
                emailPrefix + "-" + UUID.randomUUID() + "@test.invalid");

        Long profileId = jdbc.queryForObject(
                """
                INSERT INTO candidate_profiles(
                    user_id, headline, years_of_experience, target_industry,
                    preferred_location, preferred_province_code, preferred_work_mode,
                    expected_salary_min, expected_salary_max, salary_currency, salary_period)
                VALUES (?, 'Staff Engineer', 7.0, 'Công nghệ Thông tin',
                    'Thành phố Hồ Chí Minh', '79', 'REMOTE',
                    30000.00, 48000.00, 'USD', 'YEAR')
                RETURNING id
                """,
                Long.class,
                userId);

        jdbc.update(
                "INSERT INTO candidate_preferred_wards(profile_id, ward_code, ward_name) VALUES (?, ?, ?)",
                profileId, "26737", "Phường Tân Định");
        jdbc.update(
                "INSERT INTO candidate_preferred_wards(profile_id, ward_code, ward_name) VALUES (?, ?, ?)",
                profileId, "26743", "Phường Bến Thành");

        Long occupationId = jdbc.queryForObject(
                "SELECT id FROM occupations ORDER BY id LIMIT 1",
                Long.class);
        assertThat(occupationId).isNotNull();
        jdbc.update(
                "INSERT INTO candidate_target_occupations(profile_id, occupation_id) VALUES (?, ?)",
                profileId, occupationId);

        return new SeededPreferences(profileId, occupationId);
    }

    private static void insertSyntheticHistoryRow(JdbcTemplate jdbc, String version, String script) {
        Integer nextRank = jdbc.queryForObject(
                "SELECT COALESCE(MAX(installed_rank), 0) + 1 FROM flyway_schema_history",
                Integer.class);
        jdbc.update(
                """
                INSERT INTO flyway_schema_history(
                    installed_rank, version, description, type, script, checksum,
                    installed_by, execution_time, success)
                VALUES (?, ?, ?, 'SQL', ?, 123456789, current_user, 12, true)
                """,
                nextRank, version, MIGRATION_DESCRIPTION, script);
    }

    private static void assertCoreMigrationsSucceeded(JdbcTemplate jdbc) {
        List<String> appliedVersions = jdbc.queryForList(
                """
                SELECT version
                FROM flyway_schema_history
                WHERE success = true
                ORDER BY installed_rank
                """,
                String.class);
        assertThat(appliedVersions).contains("8", "9", "10", "11", "14");

        Integer failedCount = jdbc.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = false",
                Integer.class);
        assertThat(failedCount).isZero();

        Integer v14PreferencesCount = jdbc.queryForObject(
                """
                SELECT COUNT(*)
                FROM flyway_schema_history
                WHERE version = '14'
                  AND description = ?
                  AND success = true
                """,
                Integer.class,
                MIGRATION_DESCRIPTION);
        assertThat(v14PreferencesCount).isEqualTo(1);
    }

    private static void assertLegacyHistoryRowAbsent(JdbcTemplate jdbc, String legacyVersion) {
        Integer legacyCount = jdbc.queryForObject(
                """
                SELECT COUNT(*)
                FROM flyway_schema_history
                WHERE version = ?
                  AND description = ?
                """,
                Integer.class,
                legacyVersion,
                MIGRATION_DESCRIPTION);
        assertThat(legacyCount).isZero();
    }

    private static void assertCandidatePreferencesIntact(JdbcTemplate jdbc, SeededPreferences seeded) {
        Map<String, Object> profile = jdbc.queryForMap(
                """
                SELECT salary_currency, salary_period, preferred_province_code,
                       preferred_location, expected_salary_min, expected_salary_max
                FROM candidate_profiles
                WHERE id = ?
                """,
                seeded.profileId());
        assertThat(profile.get("salary_currency")).isEqualTo("USD");
        assertThat(profile.get("salary_period")).isEqualTo("YEAR");
        assertThat(profile.get("preferred_province_code")).isEqualTo("79");
        assertThat(profile.get("preferred_location")).isEqualTo("Thành phố Hồ Chí Minh");
        assertThat((BigDecimal) profile.get("expected_salary_min")).isEqualByComparingTo("30000.00");
        assertThat((BigDecimal) profile.get("expected_salary_max")).isEqualByComparingTo("48000.00");

        List<Map<String, Object>> wards = jdbc.queryForList(
                "SELECT ward_code, ward_name FROM candidate_preferred_wards WHERE profile_id = ? ORDER BY ward_code",
                seeded.profileId());
        assertThat(wards).hasSize(2);
        assertThat(wards.get(0)).containsEntry("ward_code", "26737").containsEntry("ward_name", "Phường Tân Định");
        assertThat(wards.get(1)).containsEntry("ward_code", "26743").containsEntry("ward_name", "Phường Bến Thành");

        List<Long> targetOccupations = jdbc.queryForList(
                "SELECT occupation_id FROM candidate_target_occupations WHERE profile_id = ?",
                Long.class,
                seeded.profileId());
        assertThat(targetOccupations).containsExactly(seeded.occupationId());
    }

    private record SeededPreferences(Long profileId, Long occupationId) {}

    private static void dropSchema(String url, String user, String password, String schema) {
        DriverManagerDataSource root = new DriverManagerDataSource(url, user, password);
        new JdbcTemplate(root).execute("DROP SCHEMA IF EXISTS \"" + schema + "\" CASCADE");
    }

    private static String ciUrl() {
        String url = System.getenv("AUTH_TEST_DATABASE_URL");
        if (url == null
                || !url.matches(
                        "jdbc:postgresql://(localhost|127\\.0\\.0\\.1):[0-9]+/(career_ci_test|career_pr40_review_[a-f0-9]+|sync_isolated)")) {
            throw new IllegalArgumentException(
                    "Cần database PostgreSQL kiểm thử cô lập theo cấu hình CI");
        }
        return url;
    }

    private static String requiredEnv(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("Thiếu biến môi trường " + name);
        }
        return value;
    }
}
