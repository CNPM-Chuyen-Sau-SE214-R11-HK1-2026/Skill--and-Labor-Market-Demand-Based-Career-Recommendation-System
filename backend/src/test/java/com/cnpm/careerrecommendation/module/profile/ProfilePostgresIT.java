package com.cnpm.careerrecommendation.module.profile;

import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.repository.SkillRepository;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.repository.OccupationRepository;
import com.cnpm.careerrecommendation.repository.UserSkillRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(properties = "careerrec.activity.cleanup.enabled=false")
class ProfilePostgresIT {
    private static final String PROFILE = "/api/v1/profile";
    private static final String SKILLS = PROFILE + "/skills";
    private static final String PROFILE_BODY = """
            {"headline":"Backend developer","yearsOfExperience":1.5,"expectedSalaryMin":100,
             "expectedSalaryMax":200,"preferredLocation":"HCM","workMode":"REMOTE","targetIndustry":"IT"}
            """;
    private static final String LEVEL_UPDATE = """
            {"proficiencyLevel":"EXPERT","yearsExperience":2.5}
            """;

    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    @LocalServerPort int port;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired SkillRepository skills;
    @Autowired OccupationRepository occupations;
    @Autowired UserSkillRepository userSkills;
    @Autowired JwtTokenProvider tokens;

    private User candidateA;
    private User candidateB;
    private User admin;
    private Skill skill;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> required("AUTH_TEST_DATABASE_URL"));
        registry.add("spring.datasource.username", () -> required("AUTH_TEST_DATABASE_USER"));
        registry.add("spring.datasource.password", () -> required("AUTH_TEST_DATABASE_PASSWORD"));
        registry.add("security.jwt.secret", () -> "profile-integration-test-only-key-123456789");
    }

    private static String required(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("Set " + name + " to an isolated test PostgreSQL database");
        }
        return value;
    }

    @BeforeEach
    void createFixtures() {
        candidateA = createUser(Role.ROLE_CANDIDATE);
        candidateB = createUser(Role.ROLE_CANDIDATE);
        admin = createUser(Role.ROLE_ADMIN);
        skill = skills.save(new Skill("profile-" + UUID.randomUUID(), "Test skill", null, null));
    }

    @AfterEach
    void removeFixtures() {
        for (User user : new User[]{candidateA, candidateB, admin}) {
            if (user != null) {
                users.deleteById(user.getId());
            }
        }
        if (skill != null) {
            skills.deleteById(skill.getId());
        }
    }

    @Test
    void missingProfileReturnsStandard404WithoutCreatingProfile() throws Exception {
        JsonNode error = send("GET", PROFILE, null, candidateA, 404);
        assertThat(error.path("error").asText()).isEqualTo("PROFILE_NOT_FOUND");
        assertThat(error.path("status").asInt()).isEqualTo(404);
        assertThat(error.path("path").asText()).isEqualTo(PROFILE);
        assertThat(error.path("timestamp").asText()).isNotBlank();
        assertThat(error.path("errors").isArray()).isTrue();
        assertThat(profileCount(candidateA)).isZero();
    }

    @Test
    void createsAndReadsOwnProfile() throws Exception {
        JsonNode created = send("PUT", PROFILE, PROFILE_BODY, candidateA, 200);
        JsonNode read = send("GET", PROFILE, null, candidateA, 200);
        assertThat(read.path("id")).isEqualTo(created.path("id"));
        assertThat(read.path("userId").asLong()).isEqualTo(candidateA.getId());
        assertThat(read.path("headline").asText()).isEqualTo("Backend developer");
        assertThat(read.path("yearsOfExperience").asDouble()).isEqualTo(1.5);
        assertThat(read.path("expectedSalaryMin").asInt()).isEqualTo(100);
        assertThat(read.path("expectedSalaryMax").asInt()).isEqualTo(200);
        assertThat(read.path("preferredLocation").asText()).isEqualTo("HCM");
        assertThat(read.path("targetIndustry").asText()).isEqualTo("IT");
        assertThat(read.path("workMode").asText()).isEqualTo("REMOTE");
        assertThat(read.path("updatedAt").asText()).endsWith("Z");
        send("GET", PROFILE, null, candidateB, 404);
    }

    @Test
    void updatesExistingProfileAndAppliesDefaults() throws Exception {
        JsonNode created = send("PUT", PROFILE, PROFILE_BODY, candidateA, 200);
        JsonNode updated = send("PUT", PROFILE, "{\"headline\":\"Updated\"}", candidateA, 200);
        assertThat(updated.path("id")).isEqualTo(created.path("id"));
        JsonNode read = send("GET", PROFILE, null, candidateA, 200);
        assertThat(read.path("headline").asText()).isEqualTo("Updated");
        assertThat(read.path("expectedSalaryMin").isNull()).isTrue();
        assertThat(read.path("workMode").asText()).isEqualTo("HYBRID");
        assertThat(read.path("yearsOfExperience").asDouble()).isZero();
        assertThat(read.path("salaryCurrency").asText()).isEqualTo("VND");
        assertThat(read.path("salaryPeriod").asText()).isEqualTo("MONTH");
        assertThat(read.path("preferredProvinceCode").isNull()).isTrue();
        assertThat(read.path("preferredWards").isArray()).isTrue();
        assertThat(read.path("preferredWards").size()).isZero();
        assertThat(read.path("targetOccupationIds").isArray()).isTrue();
        assertThat(read.path("targetOccupationIds").size()).isZero();
        assertThat(profileCount(candidateA)).isEqualTo(1);
    }

    @Test
    void persistsUpdatesAndValidatesProfilePreferencesWithV8Tables() throws Exception {
        Occupation occ1 = occupations.save(new Occupation("IT-OCC-1-" + UUID.randomUUID(), "IT Backend", "Công nghệ Thông tin", null));
        Occupation occ2 = occupations.save(new Occupation("IT-OCC-2-" + UUID.randomUUID(), "IT DevOps", "Công nghệ Thông tin", null));
        try {
            String fullBody = """
                    {
                      "headline": "Backend Lead",
                      "yearsOfExperience": 6,
                      "expectedSalaryMin": 2000,
                      "expectedSalaryMax": 3500,
                      "salaryCurrency": "USD",
                      "salaryPeriod": "MONTH",
                      "preferredLocation": "Tên tỉnh cũ sẽ bị ghi đè",
                      "preferredProvinceCode": "79",
                      "preferredWards": [
                        {"code": "26743", "name": "Tên phường giả"},
                        {"code": "26737", "name": "Phường Tân Định"}
                      ],
                      "workMode": "HYBRID",
                      "targetIndustry": "Công nghệ Thông tin",
                      "targetOccupationIds": [%d, %d]
                    }
                    """.formatted(occ2.getId(), occ1.getId());

            JsonNode saved = send("PUT", PROFILE, fullBody, candidateA, 200);
            assertThat(saved.path("salaryCurrency").asText()).isEqualTo("USD");
            assertThat(saved.path("salaryPeriod").asText()).isEqualTo("MONTH");
            assertThat(saved.path("preferredProvinceCode").asText()).isEqualTo("79");
            assertThat(saved.path("preferredLocation").asText()).isEqualTo("Thành phố Hồ Chí Minh");
            assertThat(saved.path("preferredWards")).hasSize(2);
            assertThat(saved.path("preferredWards").get(0).path("code").asText()).isEqualTo("26737");
            assertThat(saved.path("preferredWards").get(0).path("name").asText()).isEqualTo("Phường Tân Định");
            assertThat(saved.path("preferredWards").get(1).path("code").asText()).isEqualTo("26743");
            assertThat(saved.path("preferredWards").get(1).path("name").asText()).isEqualTo("Phường Bến Thành");
            assertThat(saved.path("targetOccupationIds")).hasSize(2);

            // Replace wards with valid Hanoi ward and clear occupations
            String updatedBody = """
                    {
                      "headline": "Backend Lead",
                      "yearsOfExperience": 6,
                      "expectedSalaryMin": 240000000,
                      "expectedSalaryMax": 360000000,
                      "salaryCurrency": "VND",
                      "salaryPeriod": "YEAR",
                      "preferredLocation": "Thành phố Hà Nội",
                      "preferredProvinceCode": "01",
                      "preferredWards": [
                        {"code": "00004", "name": "Tên giả"}
                      ],
                      "workMode": "REMOTE",
                      "targetIndustry": "Công nghệ Thông tin",
                      "targetOccupationIds": [%d]
                    }
                    """.formatted(occ1.getId());

            JsonNode replaced = send("PUT", PROFILE, updatedBody, candidateA, 200);
            assertThat(replaced.path("salaryCurrency").asText()).isEqualTo("VND");
            assertThat(replaced.path("salaryPeriod").asText()).isEqualTo("YEAR");
            assertThat(replaced.path("preferredProvinceCode").asText()).isEqualTo("01");
            assertThat(replaced.path("preferredLocation").asText()).isEqualTo("Thành phố Hà Nội");
            assertThat(replaced.path("preferredWards")).hasSize(1);
            assertThat(replaced.path("preferredWards").get(0).path("code").asText()).isEqualTo("00004");
            assertThat(replaced.path("preferredWards").get(0).path("name").asText()).isEqualTo("Phường Ba Đình");
            assertThat(replaced.path("targetOccupationIds")).hasSize(1);
            assertThat(replaced.path("targetOccupationIds").get(0).asLong()).isEqualTo(occ1.getId());

            // Reject invalid currency, orphaned/invalid/cross-province wards, invalid province, and missing occupation
            JsonNode before = send("GET", PROFILE, null, candidateA, 200);
            send("PUT", PROFILE, "{\"salaryCurrency\":\"EUR\"}", candidateA, 400);
            send("PUT", PROFILE, "{\"salaryPeriod\":\"DAY\"}", candidateA, 400);
            send("PUT", PROFILE, "{\"preferredProvinceCode\":\"99\"}", candidateA, 400);
            send("PUT", PROFILE, "{\"preferredWards\":[{\"code\":\"00004\",\"name\":\"Ba Đình\"}]}", candidateA, 400);
            send("PUT", PROFILE, "{\"preferredProvinceCode\":\"01\",\"preferredWards\":[{\"code\":\"99999\",\"name\":\"Fake\"}]}", candidateA, 400);
            send("PUT", PROFILE, "{\"preferredProvinceCode\":\"01\",\"preferredWards\":[{\"code\":\"26737\",\"name\":\"Tân Định\"}]}", candidateA, 400);
            send("PUT", PROFILE, "{\"targetOccupationIds\":[999999999]}", candidateA, 400);
            assertThat(send("GET", PROFILE, null, candidateA, 200)).isEqualTo(before);

            // Public industries endpoint includes seeded and newly created occupations
            JsonNode industries = send("GET", "/api/v1/occupations/industries", null, null, 200);
            assertThat(industries.isArray()).isTrue();
            assertThat(industries.size()).isGreaterThan(0);
        } finally {
            users.deleteById(candidateA.getId());
            candidateA = null;
            occupations.deleteById(occ1.getId());
            occupations.deleteById(occ2.getId());
        }
    }

    @Test
    void acceptsEqualAndUnpairedSalaryBounds() throws Exception {
        send("PUT", PROFILE, "{\"expectedSalaryMin\":200.00,\"expectedSalaryMax\":200}", candidateA, 200);
        JsonNode read = send("GET", PROFILE, null, candidateA, 200);
        assertThat(read.path("expectedSalaryMin").asInt()).isEqualTo(200);
        assertThat(read.path("expectedSalaryMax").asInt()).isEqualTo(200);
        send("PUT", PROFILE, "{\"expectedSalaryMin\":300,\"expectedSalaryMax\":null}", candidateA, 200);
        read = send("GET", PROFILE, null, candidateA, 200);
        assertThat(read.path("expectedSalaryMin").asInt()).isEqualTo(300);
        assertThat(read.path("expectedSalaryMax").isNull()).isTrue();
    }

    @Test
    void rejectsReversedSalaryWithoutChangingStoredProfile() throws Exception {
        send("PUT", PROFILE, PROFILE_BODY, candidateA, 200);
        JsonNode before = send("GET", PROFILE, null, candidateA, 200);
        JsonNode error = send("PUT", PROFILE, "{\"headline\":\"Invalid\",\"expectedSalaryMin\":200,\"expectedSalaryMax\":100}",
                candidateA, 400);
        assertThat(error.path("message").asText()).contains("expectedSalaryMin");
        assertThat(send("GET", PROFILE, null, candidateA, 200)).isEqualTo(before);
    }

    @Test
    void listsOnlyOwnedSkillsAndWorksBeforeProfileExists() throws Exception {
        assertThat(send("GET", SKILLS, null, candidateB, 200).size()).isZero();
        send("POST", SKILLS, addBody(skill.getId()), candidateA, 201);
        assertThat(send("GET", SKILLS, null, candidateA, 200).size()).isEqualTo(1);
        assertThat(send("GET", SKILLS, null, candidateB, 200).size()).isZero();
        assertThat(profileCount(candidateA)).isZero();
        JsonNode profile = send("PUT", PROFILE, PROFILE_BODY, candidateA, 200);
        assertThat(profile.path("skillsCount").asLong()).isEqualTo(1);
    }

    @Test
    void createsSkillLinkedToOwnerAndCatalog() throws Exception {
        JsonNode created = send("POST", SKILLS, addBody(skill.getId()), candidateA, 201);
        assertThat(created.path("skillId").asLong()).isEqualTo(skill.getId());
        assertThat(created.path("skillName").asText()).isEqualTo(skill.getName());
        assertThat(created.path("createdAt").asText()).endsWith("Z");
        var row = userSkills.findByUserIdAndSkillId(candidateA.getId(), skill.getId()).orElseThrow();
        assertThat(row.getYearsOfExperience()).isEqualByComparingTo("1.5");
        JsonNode listed = send("GET", SKILLS, null, candidateA, 200).get(0);
        assertThat(listed.path("skillCode").asText()).isEqualTo(skill.getCode());
        assertThat(listed.path("verified").asBoolean()).isFalse();
    }

    @Test
    void rejectsMissingCatalogSkill() throws Exception {
        Skill removed = skills.save(new Skill("missing-" + UUID.randomUUID(), "Removed skill", null, null));
        skills.deleteById(removed.getId());
        JsonNode error = send("POST", SKILLS, addBody(removed.getId()), candidateA, 404);
        assertThat(error.path("error").asText()).isEqualTo("SKILL_NOT_FOUND");
        assertThat(userSkills.countByUserId(candidateA.getId())).isZero();
    }

    @Test
    void rejectsDuplicateForSameOwnerButAllowsOtherOwner() throws Exception {
        send("POST", SKILLS, addBody(skill.getId()), candidateA, 201);
        JsonNode error = send("POST", SKILLS, addBody(skill.getId()), candidateA, 409);
        assertThat(error.path("error").asText()).isEqualTo("SKILL_ALREADY_EXISTS");
        send("POST", SKILLS, addBody(skill.getId()), candidateB, 201);
        assertThat(userSkills.countByUserId(candidateA.getId())).isEqualTo(1);
        assertThat(userSkills.countByUserId(candidateB.getId())).isEqualTo(1);
    }

    @Test
    void updatesByCatalogIdAndOnlyChangesAllowedFields() throws Exception {
        send("POST", SKILLS, addBody(skill.getId()), candidateA, 201);
        JsonNode updated = send("PUT", skillPath(), LEVEL_UPDATE, candidateA, 200);
        assertThat(updated.path("skillId").asLong()).isEqualTo(skill.getId());
        assertThat(updated.path("proficiencyLevel").asText()).isEqualTo("EXPERT");
        assertThat(updated.path("yearsExperience").asDouble()).isEqualTo(2.5);
        send("PUT", skillPath(), "{\"yearsExperience\":null,\"verified\":true}", candidateA, 400);
        send("PUT", skillPath(), "{\"proficiencyLevel\":\"ADVANCED\"}", candidateA, 200);
        JsonNode listed = send("GET", SKILLS, null, candidateA, 200).get(0);
        assertThat(listed.path("proficiencyLevel").asText()).isEqualTo("ADVANCED");
        assertThat(listed.path("yearsExperience").asDouble()).isEqualTo(2.5);
        assertThat(listed.path("verified").asBoolean()).isFalse();
    }

    @Test
    void deletesOnlyOwnSkillAndRepeatReturns404() throws Exception {
        send("POST", SKILLS, addBody(skill.getId()), candidateA, 201);
        send("POST", SKILLS, addBody(skill.getId()), candidateB, 201);
        send("DELETE", skillPath(), null, candidateA, 204);
        send("DELETE", skillPath(), null, candidateA, 404);
        assertThat(send("GET", SKILLS, null, candidateA, 200).size()).isZero();
        assertThat(send("GET", SKILLS, null, candidateB, 200).size()).isEqualTo(1);
        assertThat(skills.existsById(skill.getId())).isTrue();
    }

    @Test
    void candidateCannotUpdateOrDeleteAnotherCandidatesSkill() throws Exception {
        send("POST", SKILLS, addBody(skill.getId()), candidateA, 201);
        JsonNode before = send("GET", SKILLS, null, candidateA, 200);
        assertThat(send("PUT", skillPath(), LEVEL_UPDATE, candidateB, 404)
                .path("error").asText()).isEqualTo("SKILL_NOT_FOUND");
        assertThat(send("DELETE", skillPath(), null, candidateB, 404)
                .path("error").asText()).isEqualTo("SKILL_NOT_FOUND");
        assertThat(send("GET", SKILLS, null, candidateA, 200)).isEqualTo(before);
    }

    @Test
    void rejectsMissingAuthenticationAndWrongRole() throws Exception {
        assertThat(send("GET", PROFILE, null, null, 401).path("status").asInt()).isEqualTo(401);
        assertThat(send("PUT", PROFILE, PROFILE_BODY, admin, 403).path("status").asInt()).isEqualTo(403);
        assertThat(send("POST", SKILLS, addBody(skill.getId()), admin, 403).path("status").asInt()).isEqualTo(403);
        assertThat(profileCount(admin)).isZero();
    }

    @Test
    void rejectsInvalidInputsAndOwnerInjection() throws Exception {
        send("PUT", PROFILE, "{\"userId\":" + candidateB.getId() + "}", candidateA, 400);
        send("PUT", PROFILE, "{\"workMode\":\"UNKNOWN\",\"yearsOfExperience\":-1}", candidateA, 400);
        assertThat(profileCount(candidateA)).isZero();
        assertThat(profileCount(candidateB)).isZero();
    }

    @Test
    void rejectsInvalidSkillRequestsWithBusinessCodeAndNoDatabaseChange() throws Exception {
        String[] invalidBodies = {
                "{\"skillId\":" + skill.getId() + "}",
                "{\"skillId\":" + skill.getId() + ",\"proficiencyLevel\":\"MASTER\"}",
                "{\"skillId\":" + skill.getId() + ",\"proficiencyLevel\":\"EXPERT\",\"yearsExperience\":-1}",
                "{\"skillId\":" + skill.getId() + ",\"proficiencyLevel\":\"EXPERT\",\"yearsExperience\":1000}",
                "{\"skillId\":" + skill.getId() + ",\"proficiencyLevel\":\"EXPERT\",\"yearsExperience\":1.55}",
                "{\"skillId\":" + skill.getId() + ".5,\"proficiencyLevel\":\"EXPERT\"}"
        };
        for (String body : invalidBodies) {
            JsonNode error = send("POST", SKILLS, body, candidateA, 400);
            assertThat(error.path("error").asText()).isEqualTo("INVALID_SKILL_REQUEST");
        }
        assertThat(send("PUT", SKILLS + "/invalid", LEVEL_UPDATE, candidateA, 400)
                .path("error").asText()).isEqualTo("INVALID_SKILL_REQUEST");
        assertThat(userSkills.countByUserId(candidateA.getId())).isZero();
    }

    @Test
    void acceptsEquivalentSingleDecimalRepresentation() throws Exception {
        String body = "{\"skillId\":" + skill.getId()
                + ",\"proficiencyLevel\":\"INTERMEDIATE\",\"yearsExperience\":1.50}";

        send("POST", SKILLS, body, candidateA, 201);

        assertThat(userSkills.findByUserIdAndSkillId(candidateA.getId(), skill.getId()).orElseThrow()
                .getYearsOfExperience()).isEqualByComparingTo("1.5");
    }

    @Test
    void concurrentWritesKeepSingleProfileAndSkill() throws Exception {
        var pool = Executors.newFixedThreadPool(2);
        try {
            var first = pool.submit(() -> send("PUT", PROFILE, PROFILE_BODY, candidateA, 200));
            var second = pool.submit(() -> send("PUT", PROFILE, PROFILE_BODY, candidateA, 200));
            assertThat(first.get(20, TimeUnit.SECONDS).path("id"))
                    .isEqualTo(second.get(20, TimeUnit.SECONDS).path("id"));
            assertThat(profileCount(candidateA)).isEqualTo(1);

            var firstAdd = pool.submit(() -> request("POST", SKILLS, addBody(skill.getId()), candidateA).statusCode());
            var secondAdd = pool.submit(() -> request("POST", SKILLS, addBody(skill.getId()), candidateA).statusCode());
            assertThat(java.util.List.of(firstAdd.get(20, TimeUnit.SECONDS), secondAdd.get(20, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(201, 409);
            assertThat(userSkills.countByUserId(candidateA.getId())).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }

    private User createUser(Role role) {
        return users.save(new User(UUID.randomUUID() + "@profile.test", "unused-test-hash", "Profile test", role));
    }

    private int profileCount(User user) {
        return jdbc.queryForObject("select count(*) from candidate_profiles where user_id = ?",
                Integer.class, user.getId());
    }

    private String skillPath() {
        return SKILLS + "/" + skill.getId();
    }

    private String addBody(Long skillId) {
        return """
                {"skillId":%d,"proficiencyLevel":"INTERMEDIATE","yearsExperience":1.5}
                """.formatted(skillId);
    }

    private JsonNode send(String method, String path, String body, User user, int expectedStatus) throws Exception {
        var response = request(method, path, body, user);
        assertThat(response.statusCode()).as("%s %s -> %s", method, path, response.body()).isEqualTo(expectedStatus);
        if (expectedStatus == 204) {
            assertThat(response.body()).isEmpty();
            return mapper.nullNode();
        }
        return mapper.readTree(response.body());
    }

    private HttpResponse<String> request(String method, String path, String body, User user) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .timeout(Duration.ofSeconds(15))
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        if (body != null) {
            builder.header("Content-Type", "application/json");
        }
        if (user != null) {
            builder.header("Authorization", "Bearer " + tokens.generateToken(user));
        }
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }
}
