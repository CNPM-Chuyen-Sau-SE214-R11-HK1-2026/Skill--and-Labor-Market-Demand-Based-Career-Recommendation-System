package com.cnpm.careerrecommendation.module.profile;

import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.entity.OccupationGroup;
import com.cnpm.careerrecommendation.repository.CandidateProfileRepository;
import com.cnpm.careerrecommendation.repository.MarketDemandIndicatorRepository;
import com.cnpm.careerrecommendation.repository.OccupationGroupRepository;
import com.cnpm.careerrecommendation.repository.OccupationRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;

import static org.assertj.core.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(properties = "careerrec.activity.cleanup.enabled=false")
class SavedOccupationPostgresIT {
    private static final String PATH = "/api/v1/profile/saved-occupations";
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    @LocalServerPort int port;
    @Autowired UserRepository users;
    @Autowired OccupationRepository occupations;
    @Autowired OccupationGroupRepository occupationGroups;
    @Autowired CandidateProfileRepository profiles;
    @Autowired MarketDemandIndicatorRepository indicators;
    @Autowired JwtTokenProvider tokens;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    User a;
    User b;
    User admin;
    Occupation first;
    Occupation second;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> required("AUTH_TEST_DATABASE_URL"));
        registry.add("spring.datasource.username", () -> required("AUTH_TEST_DATABASE_USER"));
        registry.add("spring.datasource.password", () -> required("AUTH_TEST_DATABASE_PASSWORD"));
        registry.add("security.jwt.secret", () -> "saved-occupation-integration-test-only-123456789");
    }

    private static String required(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("Set " + name + " to an isolated test PostgreSQL database");
        }
        return value;
    }

    @BeforeEach
    void fixtures() {
        a = user(Role.ROLE_CANDIDATE);
        b = user(Role.ROLE_CANDIDATE);
        admin = user(Role.ROLE_ADMIN);
        first = occupations.saveAndFlush(new Occupation("saved-" + UUID.randomUUID(), "First", "IT", null));
        second = occupations.saveAndFlush(new Occupation("saved-" + UUID.randomUUID(), "Second", null, null));
    }

    @AfterEach
    void cleanup() {
        for (User user : new User[]{a, b, admin}) {
            if (user != null) users.deleteById(user.getId());
        }
        for (Occupation occupation : new Occupation[]{first, second}) {
            if (occupation != null) occupations.deleteById(occupation.getId());
        }
    }

    @Test
    void candidateCanSaveReadAndDeleteBeforeCreatingProfile() throws Exception {
        assertThat(send("GET", PATH, a, 200).isEmpty()).isTrue();
        JsonNode created = send("POST", path(first), a, 200);
        assertThat(created.path("occupationId").asLong()).isEqualTo(first.getId());
        assertThat(created.path("occupationCode").asText()).isEqualTo(first.getCode());
        assertThat(created.path("occupationTitle").asText()).isEqualTo("First");
        assertThat(created.path("industry").asText()).isEqualTo("IT");
        assertThat(created.path("savedAt").asText()).endsWith("Z");
        assertThat(created.has("user")).isFalse();
        assertThat(created.has("passwordHash")).isFalse();
        assertThat(send("GET", PATH, a, 200).get(0)).isEqualTo(created);
        send("DELETE", path(first), a, 204);
        assertThat(count(a)).isZero();
        assertThat(send("GET", PATH, a, 200).isEmpty()).isTrue();
    }

    @Test
    void repeatedSaveIsIdempotentAndDoesNotChangeTimestamp() throws Exception {
        JsonNode created = send("POST", path(first), a, 200);
        assertThat(send("POST", path(first), a, 200)).isEqualTo(created);
        assertThat(count(a)).isEqualTo(1);
    }

    @Test
    void ownershipCannotBeOverriddenAndOtherUsersSaveCannotBeDeleted() throws Exception {
        send("POST", path(first), a, 200);
        assertThat(send("GET", PATH + "?userId=" + a.getId(), b, 200).isEmpty()).isTrue();
        assertThat(send("DELETE", path(first) + "?userId=" + a.getId(), b, 404)
                .path("error").asText()).isEqualTo("SAVED_OCCUPATION_NOT_FOUND");
        assertThat(count(a)).isEqualTo(1);
        send("POST", path(first), b, 200);
        send("DELETE", path(first), b, 204);
        assertThat(count(a)).isEqualTo(1);
    }

    @Test
    void missingOccupationAndMissingBookmarkHaveDocumented404() throws Exception {
        assertThat(send("POST", PATH + "/" + Long.MAX_VALUE, a, 404).path("error").asText())
                .isEqualTo("OCCUPATION_NOT_FOUND");
        assertThat(send("DELETE", path(first), a, 404).path("error").asText())
                .isEqualTo("SAVED_OCCUPATION_NOT_FOUND");
        assertThat(count(a)).isZero();
    }

    @Test
    void invalidIdsReturnStandard400WithoutMutation() throws Exception {
        for (String id : List.of("abc", "0", "-1", "9223372036854775808")) {
            for (String method : List.of("POST", "DELETE")) {
                JsonNode error = send(method, PATH + "/" + id, a, 400);
                assertThat(error.path("error").asText()).isEqualTo("INVALID_SAVED_OCCUPATION_REQUEST");
                assertThat(error.path("status").asInt()).isEqualTo(400);
                assertThat(error.path("errors").isArray()).isTrue();
                assertThat(error.path("timestamp").asText()).isNotBlank();
            }
        }
        assertThat(count(a)).isZero();
    }

    @Test
    void anonymousAndAdminCannotAccessCandidateBookmarks() throws Exception {
        for (String method : List.of("GET", "POST", "DELETE")) {
            String target = method.equals("GET") ? PATH : path(first);
            send(method, target, null, 401);
            send(method, target, admin, 403);
        }
        assertThat(count(a)).isZero();
    }

    @Test
    void invalidBearerCannotReadCreateOrDelete() throws Exception {
        send("POST", path(first), a, 200);
        for (String method : List.of("GET", "POST", "DELETE")) {
            String target = method.equals("GET") ? PATH : path(first);
            assertThat(sendBearer(method, target, "not-a-valid-jwt", 401).path("status").asInt())
                    .isEqualTo(401);
        }
        assertThat(count(a)).isEqualTo(1);
    }

    @Test
    void disablingAccountRevokesPreviouslyIssuedTokenWithoutChangingBookmarks() throws Exception {
        send("POST", path(first), a, 200);
        String token = tokens.generateToken(a);
        jdbc.update("UPDATE users SET is_active = false WHERE id = ?", a.getId());
        for (String method : List.of("GET", "POST", "DELETE")) {
            sendBearer(method, method.equals("GET") ? PATH : path(first), token, 401);
        }
        assertThat(count(a)).isEqualTo(1);
    }

    @Test
    void roleChangeRevokesOldCandidateTokenAndNewAdminTokenIsForbidden() throws Exception {
        send("POST", path(first), a, 200);
        String oldToken = tokens.generateToken(a);
        jdbc.update("UPDATE users SET role = 'ROLE_ADMIN' WHERE id = ?", a.getId());
        for (String method : List.of("GET", "POST", "DELETE")) {
            sendBearer(method, method.equals("GET") ? PATH : path(first), oldToken, 401);
        }
        User updated = users.findById(a.getId()).orElseThrow();
        send("GET", PATH, updated, 403);
        assertThat(count(a)).isEqualTo(1);
    }

    @Test
    void nullableIndustryRoundTripsWithoutLosingResponseFields() throws Exception {
        JsonNode created = send("POST", path(second), a, 200);
        assertThat(created.has("industry")).isTrue();
        assertThat(created.path("industry").isNull()).isTrue();
        assertThat(send("GET", PATH, a, 200).get(0)).isEqualTo(created);
    }

    @Test
    void unsupportedUpdateMethodDoesNotChangeStoredBookmark() throws Exception {
        JsonNode created = send("POST", path(first), a, 200);
        assertThat(send("PUT", path(first), a, 405).path("status").asInt()).isEqualTo(405);
        assertThat(send("GET", PATH, a, 200).get(0)).isEqualTo(created);
        assertThat(count(a)).isEqualTo(1);
    }

    @Test
    void rejectsEveryNonEmptyBodyIncludingChunkedWithoutChangingDatabase() throws Exception {
        JsonNode original = send("POST", path(first), a, 200);
        for (String method : List.of("GET", "POST", "DELETE")) {
            String target = method.equals("GET") ? PATH : method.equals("POST") ? path(second) : path(first);
            for (String payload : List.of("{\"userId\":" + b.getId() + "}", "{}", "null", "[]", "{broken", " ")) {
                for (boolean chunked : List.of(false, true)) {
                    byte[] bytes = payload.getBytes(StandardCharsets.UTF_8);
                    var publisher = chunked
                            ? HttpRequest.BodyPublishers.ofInputStream(() -> new java.io.ByteArrayInputStream(bytes))
                            : HttpRequest.BodyPublishers.ofByteArray(bytes);
                    var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + target))
                            .timeout(Duration.ofSeconds(15))
                            .header("Authorization", "Bearer " + tokens.generateToken(a))
                            .header("Content-Type", "application/json").method(method, publisher).build();
                    var response = client.send(request, HttpResponse.BodyHandlers.ofString());
                    assertThat(response.statusCode()).as("%s body=%s chunked=%s", method, payload, chunked).isEqualTo(400);
                    assertThat(mapper.readTree(response.body()).path("error").asText())
                            .isEqualTo("INVALID_SAVED_OCCUPATION_REQUEST");
                    assertThat(count(a)).isEqualTo(1);
                    assertThat(count(b)).isZero();
                }
            }
        }
        assertThat(send("GET", PATH, a, 200)).containsExactly(original);
    }

    @Test
    void concurrentFirstSaveCreatesExactlyOneRow() throws Exception {
        var pool = Executors.newFixedThreadPool(2);
        try {
            var one = pool.submit(() -> send("POST", path(first), a, 200));
            var two = pool.submit(() -> send("POST", path(first), a, 200));
            assertThat(one.get(20, TimeUnit.SECONDS)).isEqualTo(two.get(20, TimeUnit.SECONDS));
            assertThat(count(a)).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void equalTimestampsUseDeterministicNewestIdOrder() throws Exception {
        send("POST", path(first), a, 200);
        send("POST", path(second), a, 200);
        jdbc.update("UPDATE saved_occupations SET created_at = '2026-12-01T00:00:00Z' WHERE user_id = ?", a.getId());
        JsonNode list = send("GET", PATH, a, 200);
        assertThat(list.get(0).path("occupationId").asLong()).isEqualTo(second.getId());
        assertThat(list.get(1).path("occupationId").asLong()).isEqualTo(first.getId());
        assertThat(send("GET", PATH, a, 200)).isEqualTo(list);
    }

    @Test
    void migrationIsIdempotentAndUniqueConstraintAndCascadesAreReal() throws Exception {
        send("POST", path(first), a, 200);
        String sql = new ClassPathResource("db/migration/V6__add_saved_occupations.sql")
                .getContentAsString(StandardCharsets.UTF_8);
        jdbc.execute(sql);
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO saved_occupations(user_id, occupation_id) VALUES (?, ?)", a.getId(), first.getId()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThat(count(a)).isEqualTo(1);
        occupations.deleteById(first.getId());
        first = null;
        assertThat(count(a)).isZero();
        send("POST", path(second), a, 200);
        Long userId = a.getId();
        users.deleteById(userId);
        a = null;
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM saved_occupations WHERE user_id = ?",
                Long.class, userId)).isZero();
    }

    @Test
    void returnsGroupNameAndDemandRegionMatchingPreferredLocation() throws Exception {
        // F6: saved occupations include occupation group name and select demand indicator by preferred location.
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        OccupationGroup group = occupationGroups.saveAndFlush(
                new OccupationGroup("SAVED-GRP-" + suffix, "Kỹ thuật Phần mềm " + suffix, "IT fixture"));
        Occupation grouped = occupations.saveAndFlush(
                new Occupation("saved-grp-" + suffix, "Grouped Engineer", "Công nghệ Thông tin", group));
        CandidateProfile profile = new CandidateProfile(a);
        profile.setPreferredLocation(" hcmc ");
        profiles.saveAndFlush(profile);
        indicators.saveAndFlush(new MarketDemandIndicator(
                grouped, "HANOI", new BigDecimal("79.00"), LocalDate.of(2026, 11, 2)));
        indicators.saveAndFlush(new MarketDemandIndicator(
                grouped, "NATIONAL", new BigDecimal("80.00"), LocalDate.of(2026, 11, 1)));
        indicators.saveAndFlush(new MarketDemandIndicator(
                grouped, "HCMC", new BigDecimal("82.50"), LocalDate.of(2026, 11, 1)));

        try {
            JsonNode created = send("POST", path(grouped), a, 200);
            assertThat(created.path("groupName").asText()).isEqualTo(group.getName());
            assertThat(created.path("industry").asText()).isEqualTo("Công nghệ Thông tin");
            assertThat(created.path("demandRegion").asText()).isEqualTo("HCMC");
            assertThat(created.path("demandScore").decimalValue()).isEqualByComparingTo("82.50");

            JsonNode list = send("GET", PATH, a, 200);
            assertThat(list).hasSize(1);
            assertThat(list.get(0)).isEqualTo(created);
        } finally {
            occupations.deleteById(grouped.getId());
            occupationGroups.deleteById(group.getId());
        }
    }

    private String path(Occupation occupation) {
        return PATH + "/" + occupation.getId();
    }

    private User user(Role role) {
        return users.saveAndFlush(new User(UUID.randomUUID() + "@saved.test", "unused-test-hash", "Saved test", role));
    }

    private long count(User user) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM saved_occupations WHERE user_id = ?", Long.class, user.getId());
    }

    private JsonNode send(String method, String path, User user, int status) throws Exception {
        return sendBearer(method, path, user == null ? null : tokens.generateToken(user), status);
    }

    private JsonNode sendBearer(String method, String path, String bearer, int status) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .timeout(Duration.ofSeconds(15)).method(method, HttpRequest.BodyPublishers.noBody());
        if (bearer != null) request.header("Authorization", "Bearer " + bearer);
        var response = client.send(request.build(), HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).as("%s %s -> %s", method, path, response.body()).isEqualTo(status);
        if (status == 204) {
            assertThat(response.body()).isEmpty();
            return mapper.nullNode();
        }
        return mapper.readTree(response.body());
    }
}
