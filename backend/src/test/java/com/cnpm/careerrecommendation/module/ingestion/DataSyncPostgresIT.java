package com.cnpm.careerrecommendation.module.ingestion;

import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.module.admin.audit.AdminAuditService;
import com.cnpm.careerrecommendation.repository.OccupationSkillRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.CompletableFuture;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.core.io.ClassPathResource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "careerrec.activity.cleanup.enabled=false", "CAREERREC_DATA_PUBLICATION_ENABLED=true",
        "CAREERREC_DATA_SYNC_ENABLED=false"
})
class DataSyncPostgresIT {
    @LocalServerPort private int port;
    @Autowired private JdbcTemplate db;
    @Autowired private TransactionTemplate transaction;
    @Autowired private ObjectMapper json;
    @Autowired private PublicationService publication;
    @Autowired private AdminAuditService audit;
    @Autowired private UserRepository users;
    @Autowired private JwtTokenProvider tokens;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", DataSyncPostgresIT::ciUrl);
        registry.add("spring.datasource.username", () -> System.getenv("AUTH_TEST_DATABASE_USER"));
        registry.add("spring.datasource.password", () -> System.getenv("AUTH_TEST_DATABASE_PASSWORD"));
        registry.add("security.jwt.secret", () -> "data-sync-integration-test-key-123456789");
    }

    @Test
    void upgradesLegacyDataSyncV15AlongsideMainCandidateV15WithoutLosingEitherSchema() throws Exception {
        String url = ciUrl();
        String user = System.getenv("AUTH_TEST_DATABASE_USER"), password = System.getenv("AUTH_TEST_DATABASE_PASSWORD");
        String schema = "sync_bridge_" + UUID.randomUUID().toString().replace("-", "");
        Path legacyMigrations = Files.createTempDirectory("careerrec-legacy-v15-");
        var migrationRoot = new ClassPathResource("db/migration").getFile().toPath();
        try (var files = Files.list(migrationRoot)) {
            files.filter(path -> path.getFileName().toString().matches("V(?:[1-9]|1[0-4])__.*\\.sql"))
                    .forEach(path -> {
                        try {
                            Files.copy(path, legacyMigrations.resolve(path.getFileName()), StandardCopyOption.REPLACE_EXISTING);
                        } catch (IOException error) {
                            throw new java.io.UncheckedIOException(error);
                        }
                    });
        }
        Files.copy(new ClassPathResource("migration-compat/V15__data_sync_lifecycle.sql").getInputStream(),
                legacyMigrations.resolve("V15__data_sync_lifecycle.sql"), StandardCopyOption.REPLACE_EXISTING);

        var oldFlyway = Flyway.configure().dataSource(url, user, password)
                .locations("filesystem:" + legacyMigrations.toAbsolutePath().toString().replace('\\', '/'))
                .schemas(schema).load();
        try {
            oldFlyway.migrate();
            var source = new DriverManagerDataSource(url + "?currentSchema=" + schema, user, password);
            var candidateSchema = new JdbcTemplate(source);
            candidateSchema.execute("ALTER TABLE candidate_profiles "
                    + "ADD COLUMN IF NOT EXISTS salary_currency VARCHAR(3) NOT NULL DEFAULT 'VND', "
                    + "ADD COLUMN IF NOT EXISTS salary_period VARCHAR(5) NOT NULL DEFAULT 'MONTH', "
                    + "ADD COLUMN IF NOT EXISTS preferred_province_code VARCHAR(10)");
            if (candidateSchema.queryForObject("select count(*) from pg_constraint "
                    + "where conname='chk_candidate_profiles_salary_currency' and conrelid='candidate_profiles'::regclass",
                    Integer.class) == 0)
                candidateSchema.execute("ALTER TABLE candidate_profiles ADD CONSTRAINT "
                        + "chk_candidate_profiles_salary_currency CHECK (salary_currency IN ('VND','USD'))");
            if (candidateSchema.queryForObject("select count(*) from pg_constraint "
                    + "where conname='chk_candidate_profiles_salary_period' and conrelid='candidate_profiles'::regclass",
                    Integer.class) == 0)
                candidateSchema.execute("ALTER TABLE candidate_profiles ADD CONSTRAINT "
                        + "chk_candidate_profiles_salary_period CHECK (salary_period IN ('MONTH','YEAR'))");
            candidateSchema.execute("CREATE INDEX IF NOT EXISTS idx_candidate_profiles_preferred_province_code "
                    + "ON candidate_profiles(preferred_province_code)");
            candidateSchema.execute("CREATE TABLE IF NOT EXISTS candidate_preferred_wards ("
                    + "profile_id BIGINT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE, "
                    + "ward_code VARCHAR(10) NOT NULL, ward_name VARCHAR(150) NOT NULL, "
                    + "PRIMARY KEY(profile_id, ward_code))");
            candidateSchema.execute("CREATE INDEX IF NOT EXISTS idx_candidate_preferred_wards_ward_code "
                    + "ON candidate_preferred_wards(ward_code)");
            candidateSchema.execute("CREATE TABLE IF NOT EXISTS candidate_target_occupations ("
                    + "profile_id BIGINT NOT NULL REFERENCES candidate_profiles(id) ON DELETE CASCADE, "
                    + "occupation_id BIGINT NOT NULL REFERENCES occupations(id) ON DELETE CASCADE, "
                    + "PRIMARY KEY(profile_id, occupation_id))");
            candidateSchema.execute("CREATE INDEX IF NOT EXISTS idx_candidate_target_occupations_occupation_id "
                    + "ON candidate_target_occupations(occupation_id)");

            assertThat(candidateSchema.update("""
                    delete from flyway_schema_history
                    where version='15' and description='data sync lifecycle' and checksum=-1324002434
                      and success=true and installed_rank=(select max(installed_rank) from flyway_schema_history)
                    """)).isEqualTo(1);
            var currentFlyway = Flyway.configure().dataSource(url, user, password).schemas(schema).load();
            currentFlyway.migrate();
            currentFlyway.validate();

            var verification = new JdbcTemplate(source);
            assertThat(verification.queryForObject("select count(*) from data_sync_schedule", Integer.class)).isZero();
            assertThat(verification.queryForObject("select count(*) from information_schema.columns "
                    + "where table_schema=? and table_name='candidate_profiles' and column_name='salary_currency'",
                    Integer.class, schema)).isEqualTo(1);
            // Fully migrated: later migrations (V17+) may follow the Data Sync V16 bridge.
            assertThat(currentFlyway.info().pending()).isEmpty();
            assertThat(currentFlyway.info().applied()).filteredOn(item -> item.getVersion() != null)
                    .extracting(item -> item.getVersion().getVersion()).contains("15", "16");
        } finally {
            new JdbcTemplate(new DriverManagerDataSource(url, user, password))
                    .execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
            try (var paths = Files.walk(legacyMigrations)) {
                paths.sorted(java.util.Comparator.reverseOrder()).forEach(path -> {
                    try { Files.deleteIfExists(path); }
                    catch (IOException error) { throw new java.io.UncheckedIOException(error); }
                });
            }
        }
    }

    @Test
    void recordsAuthenticatedManualSyncWithoutProviderSecrets() throws Exception {
        User admin = qaAdmin();
        var actor = new AuthenticatedUser(admin.getId(), admin.getEmail(), Role.ROLE_ADMIN);
        String secret = "fixture-credential-not-for-audit";
        var observation = new SyncProvider.Observation("OCCUPATION", URI.create("https://example.invalid/taxonomy"),
                UUID.randomUUID().toString(), "1", null, null, null, Map.of("privateFixture", secret));
        var release = new CountDownLatch(0);
        var provider = new Fixture(observation, new CountDownLatch(1), release);
        var service = new DataSyncService(db, transaction, json, List.of(provider), true, "-", audit);
        try {
            Instant before = Instant.now().minusSeconds(1);
            assertThat(service.submit("TEST", actor)).isTrue();
            await(service);
            Long runId = db.queryForObject("select id from data_sync_runs where requested_by=? and status='SUCCESS'",
                    Long.class, admin.getEmail());
            var events = audit.search("DATA_SYNC_STARTED", admin.getEmail(), "DATA_SYNC_RUN", runId.toString(),
                    before, null, null, 0, 10).content();
            assertThat(events).singleElement().satisfies(event -> {
                assertThat(event.getActorId()).isEqualTo(admin.getId());
                assertThat(event.getActorLabel()).isEqualTo(admin.getEmail());
                assertThat(event.getTargetType()).isEqualTo("DATA_SYNC_RUN");
                assertThat(event.getTargetId()).isEqualTo(runId.toString());
                assertThat(event.getOccurredAt()).isBetween(before, Instant.now().plusSeconds(1));
                assertThat(event.getSummary()).contains("TEST").doesNotContain(secret);
            });
        } finally {
            service.stop();
        }
    }

    @Test
    void cancelsRunViaAdminApiWithoutIngestingAndCanRerun() throws Exception {
        User admin = qaAdmin();
        User candidate = users.save(new User(UUID.randomUUID() + "@test.invalid", "unused-test-hash",
                "Ứng viên kiểm thử", Role.ROLE_CANDIDATE));
        var actor = new AuthenticatedUser(admin.getId(), admin.getEmail(), Role.ROLE_ADMIN);
        var observation = new SyncProvider.Observation("OCCUPATION", URI.create("https://example.invalid/taxonomy"),
                UUID.randomUUID().toString(), "1", null, null, null, Map.of("title", "Nghề kiểm thử"));
        var started = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var service = new DataSyncService(db, transaction, json, List.of(new Fixture(observation, started, release)),
                true, "-", audit);
        try {
            assertThat(service.submit("TEST", actor)).isTrue();
            assertThat(started.await(5, TimeUnit.SECONDS)).isTrue();
            assertThat(service.submit("TEST", actor)).isFalse();
            long id = db.queryForObject("select id from data_sync_runs where requested_by=?", Long.class, admin.getEmail());
            String url = "/api/v1/admin/data-sync/runs/" + id + "/cancel";
            assertThat(mappingRequest("POST", url, null, null).get().statusCode()).isEqualTo(401);
            assertThat(mappingRequest("POST", url, null, candidate).get().statusCode()).isEqualTo(403);
            assertThat(mappingRequest("POST", url, null, admin).get().statusCode()).isEqualTo(202);
            assertThat(mappingRequest("POST", url, null, admin).get().statusCode()).isEqualTo(409);
            release.countDown();
            await(service);
            assertThat(db.queryForObject("select status from data_sync_runs where id=?", String.class, id))
                    .isEqualTo("CANCELLED");
            assertThat(db.queryForObject("select count(*) from data_sync_observations where run_id=?", Long.class, id))
                    .isZero();
            assertThat(audit.search("DATA_SYNC_CANCELLED", admin.getEmail(), "DATA_SYNC_RUN", Long.toString(id),
                    null, null, "CANCELLED", 0, 10).content()).hasSize(1);
            assertThat(audit.search("DATA_SYNC_CANCEL_REQUESTED", admin.getEmail(), "DATA_SYNC_RUN", Long.toString(id),
                    null, null, "REJECTED", 0, 10).content()).hasSize(1);
            assertThat(service.submit("TEST", actor)).isTrue();
            await(service);
            assertThat(db.queryForObject("select status from data_sync_runs where requested_by=? order by id desc limit 1",
                    String.class, admin.getEmail())).isEqualTo("SUCCESS");
        } finally {
            release.countDown();
            service.stop();
        }
    }

    @Test
    void scheduleRejectsInvalidCronAndPersistsEnabledOrDisabled() throws Exception {
        User admin = qaAdmin();
        String url = "/api/v1/admin/data-sync/schedule";
        assertThat(mappingRequest("POST", url, "{\"enabled\":true,\"expression\":\"* * * * * *\"}", admin)
                .get().statusCode()).isEqualTo(400);
        assertThat(mappingRequest("POST", url, "{\"enabled\":true,\"expression\":\"0 0 3 * * *\"}", admin)
                .get().statusCode()).isEqualTo(200);
        try {
            var stored = db.queryForMap("select enabled, expression, next_run from data_sync_schedule where id=1");
            assertThat(stored).containsEntry("enabled", true).containsEntry("expression", "0 0 3 * * *");
            assertThat(((java.sql.Timestamp) stored.get("next_run")).toInstant()
                    .atZone(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).getHour()).isEqualTo(3);
            assertThat(mappingRequest("POST", url, "{\"enabled\":false,\"expression\":\"0 0 3 * * *\"}", admin)
                    .get().statusCode()).isEqualTo(200);
            assertThat(db.queryForMap("select enabled, next_run from data_sync_schedule where id=1"))
                    .containsEntry("enabled", false).containsEntry("next_run", null);
        } finally {
            db.update("delete from data_sync_schedule where id=1");
        }
    }

    @Test
    void protectsPublishedMappingsOnEveryHttpPathAndSerializesWithPublication() throws Exception {
        User admin = qaAdmin();
        var actor = new AuthenticatedUser(admin.getId(), admin.getEmail(), Role.ROLE_ADMIN);
        String suffix = UUID.randomUUID().toString().substring(0, 12);
        Long occupation = db.queryForObject("insert into occupations(code,title) values(?,?) returning id",
                Long.class, "IT-OCC-" + suffix, "Nghề thử xuất bản");
        Long skill = db.queryForObject("insert into skills(code,name,skill_type) values(?,?,'TECHNICAL') returning id",
                Long.class, "IT-SK-" + suffix, "Kỹ năng thử xuất bản");
        Long run = db.queryForObject("insert into data_sync_runs(provider,status,requested_by) values('ONET','SUCCESS',?) returning id",
                Long.class, admin.getEmail());
        String externalOccupation = "IT-occupation-" + suffix;
        String externalSkill = "IT-skill-" + suffix;
        long occupationAlias = approvedObservation(run, "OCCUPATION", externalOccupation, occupation, null, "{}");
        long skillAlias = approvedObservation(run, "SKILL", externalSkill, null, skill, "{}");
        List<Long> aliases = List.of(occupationAlias, skillAlias);
        long aliasPublication = publication.publish(aliases, publication.preview(aliases).token(), "Ánh xạ thử cô lập", actor);
        List<Long> links = List.of(approvedObservation(run, "OCCUPATION_SKILL", suffix, occupation, skill, """
                {"occupationCode":"%s","skillCode":"%s","importance":3.5}
                """.formatted(externalOccupation, externalSkill)));
        String token = publication.preview(links).token();
        String collection = "/api/v1/admin/occupations/" + occupation + "/skills";
        String item = collection + "/" + skill;
        String update = "{\"importanceWeight\":0.8,\"isRequired\":true}";
        String assign = "{\"skillId\":" + skill + ",\"importanceWeight\":0.8,\"isRequired\":true}";
        var concurrent = new java.util.concurrent.atomic.AtomicReference<CompletableFuture<HttpResponse<String>>>();
        long published = transaction.execute(status -> {
            long id = publication.publish(links, token, "Thử tranh chấp xuất bản", actor);
            concurrent.set(mappingRequest("POST", collection, assign, admin));
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
            while (!Boolean.TRUE.equals(db.queryForObject("""
                    select exists(select 1 from pg_locks where locktype='advisory'
                        and objid=? and database=(select oid from pg_database where datname=current_database()) and not granted)
                    """, Boolean.class, OccupationSkillRepository.PUBLICATION_LOCK))) {
                assertThat(concurrent.get()).isNotDone();
                assertThat(System.nanoTime()).isLessThan(deadline);
                java.util.concurrent.locks.LockSupport.parkNanos(TimeUnit.MILLISECONDS.toNanos(20));
            }
            return id;
        });

        String snapshot = publishedSnapshot(published);
        assertThat(mappingRow(occupation, skill)).isEqualTo(snapshot);
        expectMappingProtected(concurrent.get().get(10, TimeUnit.SECONDS));
        expectMappingProtected(mappingRequest("POST", collection, assign, admin).get(10, TimeUnit.SECONDS));
        expectMappingProtected(mappingRequest("PUT", item, update, admin).get(10, TimeUnit.SECONDS));
        expectMappingProtected(mappingRequest("DELETE", item, null, admin).get(10, TimeUnit.SECONDS));
        assertThat(mappingRow(occupation, skill)).isEqualTo(snapshot);
        assertThat(publishedSnapshot(published)).isEqualTo(snapshot);
        assertThat(db.queryForObject("select count(*) from admin_audit_events where actor_id=? and target_type='OCCUPATION_SKILL'",
                Long.class, admin.getId())).isZero();

        publication.rollback(published, actor);
        assertThat(mappingRow(occupation, skill)).isNull();
        assertThat(mappingRequest("POST", collection, assign, admin).get().statusCode()).isEqualTo(201);
        assertThat(mappingRequest("POST", collection, assign, admin).get().statusCode()).isEqualTo(200);
        assertThat(mappingRequest("PUT", item, "{\"isRequired\":false}", admin).get().statusCode()).isEqualTo(200);
        assertThat(mappingRequest("DELETE", item, null, admin).get().statusCode()).isEqualTo(204);
        publication.rollback(aliasPublication, actor);
    }

    @Test
    void filtersObservationsAcrossPagesWithStableCursorAndAdminRbac() throws Exception {
        User admin = qaAdmin();
        User candidate = users.save(new User("sync-" + UUID.randomUUID() + "@test.invalid", "unused-test-hash",
                "Ứng viên kiểm thử", Role.ROLE_CANDIDATE));
        Long run = db.queryForObject("insert into data_sync_runs(provider,status,requested_by) values('ONET','SUCCESS',?) returning id",
                Long.class, admin.getEmail());
        String keyword = "QA-" + UUID.randomUUID();
        String payload = json.writeValueAsString(Map.of("title", "Nhà phân tích " + keyword));
        long old = db.queryForObject("""
                insert into data_sync_observations(run_id,provider,kind,source_url,external_id,source_version,payload,status)
                values(?,'ONET','OCCUPATION','https://example.invalid/qa',?,'1',cast(? as jsonb),'PENDING') returning id
                """, Long.class, run, keyword + "-old", payload);
        db.update("""
                insert into data_sync_observations(run_id,provider,kind,source_url,external_id,source_version,payload,status)
                select ?,'ONET','OCCUPATION','https://example.invalid/qa',? || n, '1','{}'::jsonb,'PENDING'
                from generate_series(1,50) as n
                """, run, keyword + "-current-");
        db.update("""
                insert into data_sync_observations(run_id,provider,kind,source_url,external_id,source_version,payload,status)
                values (?,'ONET','SKILL','https://example.invalid/qa',?,'1',cast(? as jsonb),'PENDING'),
                       (?,'ONET','OCCUPATION','https://example.invalid/qa',?,'1',cast(? as jsonb),'REJECTED'),
                       (?,'TECHJOBS','OCCUPATION','https://example.invalid/qa',?,'1',cast(? as jsonb),'PENDING')
                """, run, keyword + "-skill", payload, run, keyword + "-rejected", payload, run, keyword + "-other", payload);

        String endpoint = "/api/v1/admin/data-sync/observations/page";
        assertThat(mappingRequest("GET", endpoint, null, null).get().statusCode()).isEqualTo(401);
        assertThat(mappingRequest("GET", endpoint, null, candidate).get().statusCode()).isEqualTo(403);
        assertThat(mappingRequest("GET", endpoint + "?kind=bad", null, admin).get().statusCode()).isEqualTo(400);

        String filters = endpoint + "?provider=ONET&kind=OCCUPATION&status=PENDING&q=" + keyword;
        var first = json.readTree(mappingRequest("GET", filters, null, admin).get().body());
        assertThat(first.path("items")).hasSize(50);
        long cursor = first.path("nextBefore").asLong();
        assertThat(cursor).isEqualTo(first.path("items").get(49).path("id").asLong()).isGreaterThan(old);
        var next = json.readTree(mappingRequest("GET", filters + "&before=" + cursor, null, admin).get().body());
        assertThat(next.path("items")).hasSize(1);
        assertThat(next.path("items").get(0).path("id").asLong()).isEqualTo(old);
        assertThat(next.path("nextBefore").isNull()).isTrue();

        var exactly50 = json.readTree(mappingRequest("GET", filters + "-current-", null, admin).get().body());
        assertThat(exactly50.path("items")).hasSize(50);
        assertThat(exactly50.path("nextBefore").isNull()).isTrue();
        String title = java.net.URLEncoder.encode("nHÀ PHÂN TÍCH " + keyword, java.nio.charset.StandardCharsets.UTF_8);
        var byTitle = json.readTree(mappingRequest("GET", endpoint +
                "?provider=ONET&kind=OCCUPATION&status=PENDING&q=" + title, null, admin).get().body());
        assertThat(byTitle.path("items")).hasSize(1);
        assertThat(byTitle.path("items").get(0).path("source_name").asText()).isEqualTo("Nhà phân tích " + keyword);
        var legacy = mappingRequest("GET", "/api/v1/admin/data-sync/observations", null, admin).get();
        assertThat(json.readTree(legacy.body()).isArray()).isTrue();
        String summaryEndpoint = "/api/v1/admin/data-sync/observations/summary";
        assertThat(mappingRequest("GET", summaryEndpoint, null, null).get().statusCode()).isEqualTo(401);
        assertThat(mappingRequest("GET", summaryEndpoint, null, candidate).get().statusCode()).isEqualTo(403);
        var summary = json.readTree(mappingRequest("GET", summaryEndpoint, null, admin).get().body());
        assertThat(summary.path("total").asLong()).isGreaterThanOrEqualTo(54);
        assertThat(summary.path("pending").asLong()).isGreaterThanOrEqualTo(53);
        assertThat(summary.path("rejected").asLong()).isGreaterThanOrEqualTo(1);

        String reject = "/api/v1/admin/data-sync/observations/bulk-reject";
        String valid = json.writeValueAsString(Map.of("ids", List.of(old)));
        String mixed = json.writeValueAsString(Map.of("ids", List.of(old, Long.MAX_VALUE)));
        assertThat(mappingRequest("POST", reject, valid, null).get().statusCode()).isEqualTo(401);
        assertThat(mappingRequest("POST", reject, valid, candidate).get().statusCode()).isEqualTo(403);
        assertThat(mappingRequest("POST", reject, mixed, admin).get().statusCode()).isEqualTo(409);
        assertThat(db.queryForObject("select status from data_sync_observations where id=?", String.class, old))
                .isEqualTo("PENDING");
        String auditCount = "select count(*) from admin_audit_events where action_code='DATA_SYNC_OBSERVATION_REJECTED'"
                + " and target_id=? and actor_id=?";
        assertThat(db.queryForObject(auditCount, Long.class, Long.toString(old), admin.getId())).isZero();
        var rejected = mappingRequest("POST", reject, valid, admin).get();
        assertThat(rejected.statusCode()).isEqualTo(200);
        assertThat(json.readTree(rejected.body()).path("rejected").asInt()).isEqualTo(1);
        assertThat(db.queryForObject(auditCount, Long.class, Long.toString(old), admin.getId())).isEqualTo(1L);
    }

    private User qaAdmin() {
        return users.save(new User("sync-" + UUID.randomUUID() + "@test.invalid", "unused-test-hash",
                "Admin kiểm thử", Role.ROLE_ADMIN));
    }

    private Long approvedObservation(long run, String kind, String external, Long occupation, Long skill, String payload) {
        return db.queryForObject("""
                insert into data_sync_observations(run_id,provider,kind,source_url,external_id,source_version,
                    occupation_id,skill_id,payload,status)
                values(?,'ONET',?,'https://example.invalid/taxonomy',?,'1',?,?,cast(? as jsonb),'APPROVED') returning id
                """, Long.class, run, kind, external, occupation, skill, payload);
    }

    private String mappingRow(Long occupation, Long skill) {
        return db.queryForList("select to_jsonb(t)::text from occupation_skills t where occupation_id=? and skill_id=?",
                String.class, occupation, skill).stream().findFirst().orElse(null);
    }

    private String publishedSnapshot(long publicationId) {
        return db.queryForObject("select published_row::text from data_publication_items where publication_id=?",
                String.class, publicationId);
    }

    private void expectMappingProtected(HttpResponse<String> response) throws IOException {
        assertThat(response.statusCode()).isEqualTo(409);
        assertThat(json.readTree(response.body()).path("error").asText()).isEqualTo("MAPPING_SOURCE_IN_USE");
    }

    private CompletableFuture<HttpResponse<String>> mappingRequest(String method, String path, String body, User admin) {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .timeout(Duration.ofSeconds(10))
                .header("Content-Type", "application/json")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        if (admin != null) request.header("Authorization", "Bearer " + tokens.generateToken(admin));
        return HttpClient.newHttpClient().sendAsync(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "ONET_VALIDATION_ARCHIVE", matches = ".+")
    void stagesRealArchiveInFreshIsolatedSchema() throws Exception {
        String url = isolatedUrl();
        String user = System.getenv("AUTH_TEST_DATABASE_USER"), password = System.getenv("AUTH_TEST_DATABASE_PASSWORD");
        String schema = "sync_" + UUID.randomUUID().toString().replace("-", "");
        var flyway = Flyway.configure().dataSource(url, user, password).schemas(schema).load();
        flyway.migrate();
        assertThat(flyway.info().applied())
                .filteredOn(migration -> migration.getVersion() != null)
                .extracting(migration -> migration.getVersion().getVersion())
                .contains("8", "9", "10", "11", "15", "16");
        flyway.validate();
        var source = new DriverManagerDataSource(url + "?currentSchema=" + schema, user, password);
        var db = new JdbcTemplate(source);
        var archive = Path.of(System.getenv("ONET_VALIDATION_ARCHIVE"));
        var provider = new OnetProvider(new ProviderHttp(), true, 10);
        var mirror = new SyncProvider() {
            public String name() { return provider.name(); }
            public boolean enabled() { return true; }
            public int priority() { return provider.priority(); }
            public List<Observation> collect() throws IOException { return OnetProvider.parse(Files.readAllBytes(archive)); }
        };
        var service = new DataSyncService(db, new TransactionTemplate(new DataSourceTransactionManager(source)),
                new ObjectMapper(), List.of(mirror), true, "-", null);
        try {
            assertThat(service.submit("ONET", "Kiểm thử bản tải thật")).isTrue();
            await(service, 120);
            assertThat(service.overview().runs().get(0)).containsEntry("status", "SUCCESS").containsEntry("inserted_count", 32341);
            assertThat(db.queryForObject("""
                    select count(*) from data_sync_observations where status='PENDING' and source_version='30.3'
                    and provider='ONET' and occupation_id is null
                    """, Long.class)).isEqualTo(32341L);
        } finally { service.stop(); }
    }

    @Test
    void upgradesV7ThroughV16AndPreservesCatalogAndApprovedObservation() throws Exception {
        String url = ciUrl();
        String user = System.getenv("AUTH_TEST_DATABASE_USER"), password = System.getenv("AUTH_TEST_DATABASE_PASSWORD");
        String schema = "sync_" + UUID.randomUUID().toString().replace("-", "");
        var base = Flyway.configure().dataSource(url, user, password).schemas(schema);
        base.target("7").load().migrate();
        var dbSource = new DriverManagerDataSource(url + "?currentSchema=" + schema, user, password);
        var db = new JdbcTemplate(dbSource);
        var occupations = catalog(db);
        assertThat(base.target("8").load().migrate().migrationsExecuted).isEqualTo(1);
        assertThat(base.target("9").load().migrate().migrationsExecuted).isEqualTo(1);
        assertThat(base.target("10").load().migrate().migrationsExecuted).isEqualTo(1);
        long oldRun = db.queryForObject("""
                insert into data_sync_runs(provider,status,requested_by) values('TEST','SUCCESS','QA trước V16')
                returning id
                """, Long.class);
        db.update("""
                insert into data_sync_observations(run_id,provider,kind,source_url,external_id,source_version,status,payload)
                values(?,'TEST','OCCUPATION','https://example.invalid/taxonomy','pre-v15','1','APPROVED','{}')
                """, oldRun);
        var lmiBeforeUpgrade = db.queryForList("select * from market_demand_indicators order by id");
        var next = base.target("16").load();
        assertThat(next.migrate().migrationsExecuted).isEqualTo(6);
        next.validate();
        assertThat(db.queryForList("select * from market_demand_indicators order by id")).isEqualTo(lmiBeforeUpgrade);
        assertThat(catalog(db)).isEqualTo(occupations);
        assertThat(db.queryForObject("select status from data_sync_observations where run_id=?", String.class, oldRun))
                .isEqualTo("APPROVED");
        var good = new SyncProvider.Observation("OCCUPATION", URI.create("https://example.invalid/taxonomy"),
                "11-1011.00", "1", null, null, null, Map.of("title", "Fixture"));
        var started = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var provider = new Fixture(good, started, release);
        var transaction = new TransactionTemplate(new DataSourceTransactionManager(dbSource));
        var service = new DataSyncService(db, transaction, new ObjectMapper(), List.of(provider), true, "0 0 4 * * *", null);
        var disabled = new DataSyncService(db, transaction, new ObjectMapper(), List.of(provider), false, "0 0 4 * * *", null);
        try {
            disabled.scheduled();
            assertThat(disabled.submit("TEST", "Kiểm thử")).isFalse();
            assertThat(disabled.overview().nextRun()).isNull();
            assertThat(disabled.overview().runs()).singleElement()
                    .satisfies(row -> assertThat(row.get("id")).isEqualTo(oldRun));
            assertThat(service.overview().nextRun()).isAfter(java.time.Instant.now());
            assertThat(service.submit("TEST", "Kiểm thử")).isTrue();
            assertThat(started.await(5, TimeUnit.SECONDS)).isTrue();
            assertThat(service.submit("TEST", "Kiểm thử")).isFalse();
            release.countDown();
            await(service);
            long occupationId = ((Number) occupations.get(0).get("id")).longValue();
            long observationId = ((Number) service.observations("PENDING", Long.MAX_VALUE).get(0).get("id")).longValue();
            assertThat(service.review(observationId, true, null, null, "Kiểm thử")).isFalse();
            assertThat(service.review(observationId, true, occupationId, null, "Kiểm thử")).isTrue();
            service.scheduled();
            await(service);
            assertThat(service.overview().runs().get(0))
                    .containsEntry("duplicate_count", 1).containsEntry("requested_by", "Lịch tự động");
            provider.phase = 1;
            assertThat(service.submit("TEST", "Kiểm thử")).isTrue();
            await(service);
            assertThat(service.overview().runs().get(0)).containsEntry("status", "FAILED");
            provider.phase = 2;
            assertThat(service.submit("TEST", "Kiểm thử")).isTrue();
            await(service);
            assertThat(service.overview().runs().get(0)).containsEntry("status", "FAILED");
            assertThat(service.observations("PENDING", Long.MAX_VALUE)).isEmpty();
            var approved = service.observations("APPROVED", Long.MAX_VALUE);
            assertThat(approved).hasSize(2);
            assertThat(db.queryForList("select * from market_demand_indicators order by id")).isEqualTo(lmiBeforeUpgrade);
            assertThat(catalog(db)).isEqualTo(occupations);
        } finally { service.stop(); disabled.stop(); }
    }

    private static List<Map<String,Object>> catalog(JdbcTemplate db) {
        return db.queryForList("select id,code,title from occupations order by id");
    }

    private static void await(DataSyncService service) throws Exception {
        await(service, 10);
    }

    private static void await(DataSyncService service, int seconds) throws Exception {
        long start = System.nanoTime();
        while (service.overview().busy() && System.nanoTime() - start < TimeUnit.SECONDS.toNanos(seconds)) Thread.sleep(150);
        assertThat(service.overview().busy()).isFalse();
    }

    private static String ciUrl() {
        String url = System.getenv("AUTH_TEST_DATABASE_URL");
        if (url == null || !url.matches("jdbc:postgresql://(localhost|127\\.0\\.0\\.1):[0-9]+/(career_ci_test|career_pr40_review_[a-f0-9]+|sync_isolated)"))
            throw new IllegalArgumentException("Cần database PostgreSQL kiểm thử cô lập theo cấu hình CI");
        return url;
    }

    private static String isolatedUrl() {
        String url = System.getenv("INGESTION_TEST_DATABASE_URL");
        if (!url.matches("jdbc:postgresql://(localhost|127\\.0\\.0\\.1):[0-9]+/sync_isolated"))
            throw new IllegalArgumentException("Cần cơ sở dữ liệu sync_isolated trên localhost");
        return url;
    }

    private static final class Fixture implements SyncProvider {
        private final Observation good;
        private final CountDownLatch started;
        private final CountDownLatch release;
        volatile int phase;
        Fixture(Observation good, CountDownLatch started, CountDownLatch release) {
            this.good = good;
            this.started = started;
            this.release = release;
        }
        public String name() { return "TEST"; }
        public boolean enabled() { return true; }
        public int priority() { return 1; }
        public List<Observation> collect() throws Exception {
            started.countDown();
            if (!release.await(5, TimeUnit.SECONDS) || phase == 1) throw new IOException("Mất kết nối giả lập");
            if (phase == 2) return List.of(new Observation("OCCUPATION", good.source(), "new", "1", null, null, null, good.payload()),
                    new Observation("SAMPLED_LMI", good.source(), "invalid", "1", null, null, Long.MAX_VALUE, good.payload()));
            return List.of(good);
        }
    }
}
