package com.cnpm.careerrecommendation.module.jobs;

import static org.assertj.core.api.Assertions.assertThat;

import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.repository.CompanyRepository;
import com.cnpm.careerrecommendation.common.repository.JobPostingRepository;
import com.cnpm.careerrecommendation.common.repository.SkillRepository;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.config.ClockConfig;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.jobs.entity.JobPostingSkill;
import com.cnpm.careerrecommendation.module.jobs.repository.JobPostingSkillRepository;
import com.cnpm.careerrecommendation.repository.CandidateProfileRepository;
import com.cnpm.careerrecommendation.repository.OccupationRepository;
import com.cnpm.careerrecommendation.repository.UserSkillRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;

/**
 * Full PostgreSQL 16 integration suite verifying all UC-21..24 audit scenarios:
 * visibility policy across all endpoints (including legacy /public/recruitment/jobs),
 * null-safe JPQL filtering, redacted unavailable bookmarks, concurrent duplicate saves,
 * IDOR isolation, idempotent unsave, evidence-only job recommendations, and skill deletion guard.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@TestPropertySource(properties = "careerrec.activity.cleanup.enabled=false")
class JobsPostgresIT {

    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final AtomicInteger companyTaxSeq = new AtomicInteger();

    @LocalServerPort int port;
    @Autowired UserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired JobPostingRepository jobs;
    @Autowired JobPostingSkillRepository jobSkills;
    @Autowired SkillRepository skills;
    @Autowired OccupationRepository occupations;
    @Autowired CandidateProfileRepository profiles;
    @Autowired UserSkillRepository userSkills;
    @Autowired JwtTokenProvider tokens;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;

    User candA;
    User candB;
    User admin;
    CompanyEntity approvedCompany;
    CompanyEntity hiddenCompany;
    Occupation occupation;
    Occupation hiddenOnlyOccupation;
    Skill skill;
    Skill unmatchedSkill;
    JobPostingEntity openTodayJob;
    JobPostingEntity expiredJob;
    JobPostingEntity closedJob;
    JobPostingEntity hiddenCompanyJob;
    JobPostingEntity undisclosedSalaryJob;
    JobPostingEntity minOnlyJob;
    JobPostingEntity maxOnlyJob;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> required("AUTH_TEST_DATABASE_URL"));
        registry.add("spring.datasource.username", () -> required("AUTH_TEST_DATABASE_USER"));
        registry.add("spring.datasource.password", () -> required("AUTH_TEST_DATABASE_PASSWORD"));
        registry.add("spring.datasource.hikari.maximum-pool-size", () -> "4");
        registry.add("security.jwt.secret", () -> "jobs-uc21-24-integration-test-secret-1234567890");
    }

    private static String required(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("Set " + name + " to an isolated test PostgreSQL database");
        }
        return value;
    }

    @BeforeEach
    void setUp() {
        LocalDate today = LocalDate.now(ClockConfig.BUSINESS_ZONE);
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        candA = createUser(Role.ROLE_CANDIDATE, "candA-" + suffix + "@test.invalid");
        candB = createUser(Role.ROLE_CANDIDATE, "candB-" + suffix + "@test.invalid");
        admin = createUser(Role.ROLE_ADMIN, "admin-" + suffix + "@test.invalid");

        occupation = occupations.saveAndFlush(new Occupation("IT-JOB-" + suffix, "Job Role " + suffix, "IT-TEST-" + suffix, null));
        hiddenOnlyOccupation = occupations.saveAndFlush(new Occupation("IT-HID-" + suffix, "Hidden Role " + suffix, "IT-TEST-" + suffix, null));
        skill = new Skill();
        skill.setCode("SK-IT-" + suffix);
        skill.setName("Skill " + suffix);
        skill = skills.saveAndFlush(skill);
        unmatchedSkill = new Skill();
        unmatchedSkill.setCode("SK-NO-" + suffix);
        unmatchedSkill.setName("Unmatched Skill " + suffix);
        unmatchedSkill = skills.saveAndFlush(unmatchedSkill);

        approvedCompany = createCompany("Approved Co " + suffix, "IT-TEST-" + suffix, "APPROVED");
        hiddenCompany = createCompany("Hidden Co " + suffix, "IT-TEST-" + suffix, "HIDDEN");

        openTodayJob = createJob(approvedCompany, occupation, "Open Today " + suffix, "TP. Hồ Chí Minh", "REMOTE",
                "MID", new BigDecimal("20000000"), new BigDecimal("35000000"), today, "OPEN", "APPROVED");
        expiredJob = createJob(approvedCompany, occupation, "Expired Yesterday " + suffix, "TP. Hồ Chí Minh", "HYBRID",
                "JUNIOR", new BigDecimal("15000000"), new BigDecimal("25000000"), today.minusDays(1), "OPEN", "APPROVED");
        closedJob = createJob(approvedCompany, occupation, "Closed Job " + suffix, "Hà Nội", "ONSITE",
                "SENIOR", new BigDecimal("30000000"), new BigDecimal("45000000"), today.plusDays(10), "CLOSED", "APPROVED");
        hiddenCompanyJob = createJob(hiddenCompany, hiddenOnlyOccupation, "Hidden Co Job " + suffix, "Đà Nẵng", "REMOTE",
                "MID", new BigDecimal("22000000"), new BigDecimal("32000000"), today.plusDays(10), "OPEN", "APPROVED");
        undisclosedSalaryJob = createJob(approvedCompany, occupation, "Undisclosed Salary " + suffix, "TP. Hồ Chí Minh", "HYBRID",
                "JUNIOR", null, null, null, "OPEN", "APPROVED");
        minOnlyJob = createJob(approvedCompany, occupation, "Min Only Salary " + suffix, "TP. Hồ Chí Minh", "REMOTE",
                "MID", new BigDecimal("15000000"), null, today.plusDays(10), "OPEN", "APPROVED");
        maxOnlyJob = createJob(approvedCompany, occupation, "Max Only Salary " + suffix, "TP. Hồ Chí Minh", "REMOTE",
                "MID", null, new BigDecimal("30000000"), today.plusDays(10), "OPEN", "APPROVED");

        jobSkills.saveAndFlush(new JobPostingSkill(openTodayJob, skill, true));
    }

    @AfterEach
    void tearDown() {
        for (JobPostingEntity job : List.of(openTodayJob, expiredJob, closedJob, hiddenCompanyJob,
                undisclosedSalaryJob, minOnlyJob, maxOnlyJob)) {
            if (job != null && job.getId() != null) {
                jdbc.update("DELETE FROM saved_jobs WHERE job_posting_id = ?", job.getId());
                jdbc.update("DELETE FROM job_posting_skills WHERE job_posting_id = ?", job.getId());
                jobs.deleteById(job.getId());
            }
        }
        if (approvedCompany != null && approvedCompany.getId() != null) companies.deleteById(approvedCompany.getId());
        if (hiddenCompany != null && hiddenCompany.getId() != null) companies.deleteById(hiddenCompany.getId());
        for (User user : List.of(candA, candB, admin)) {
            if (user != null && user.getId() != null) {
                jdbc.update("DELETE FROM candidate_profiles WHERE user_id = ?", user.getId());
                jdbc.update("DELETE FROM user_skills WHERE user_id = ?", user.getId());
                users.deleteById(user.getId());
            }
        }
        if (skill != null && skill.getId() != null) skills.deleteById(skill.getId());
        if (unmatchedSkill != null && unmatchedSkill.getId() != null) skills.deleteById(unmatchedSkill.getId());
        if (occupation != null && occupation.getId() != null) occupations.deleteById(occupation.getId());
        if (hiddenOnlyOccupation != null && hiddenOnlyOccupation.getId() != null) occupations.deleteById(hiddenOnlyOccupation.getId());
    }

    @Test
    void visibilityAndLegacyEndpointExcludeClosedExpiredAndHiddenCompanyJobs() throws Exception {
        // All-null filters must execute cleanly on PostgreSQL (no lower(bytea) error).
        JsonNode searchAll = send("GET", "/api/v1/jobs", null, 200);
        List<Long> visibleIds = searchAll.path("content").findValues("id").stream().map(JsonNode::asLong).toList();
        assertThat(visibleIds).contains(openTodayJob.getId(), undisclosedSalaryJob.getId());
        assertThat(visibleIds).doesNotContain(expiredJob.getId(), closedJob.getId(), hiddenCompanyJob.getId());

        // Legacy endpoint must also enforce the exact same eligibility rules (P0-01).
        JsonNode legacy = send("GET", "/api/v1/public/recruitment/jobs", null, 200);
        List<Long> legacyIds = legacy.findValues("id").stream().map(JsonNode::asLong).toList();
        assertThat(legacyIds).contains(openTodayJob.getId(), undisclosedSalaryJob.getId());
        assertThat(legacyIds).doesNotContain(expiredJob.getId(), closedJob.getId(), hiddenCompanyJob.getId());

        // Filters endpoint must not expose hidden company or hidden-company-only occupation (P1-03).
        JsonNode filters = send("GET", "/api/v1/jobs/filters", null, 200);
        List<Long> filterCompanyIds = filters.path("companies").findValues("id").stream().map(JsonNode::asLong).toList();
        assertThat(filterCompanyIds).contains(approvedCompany.getId()).doesNotContain(hiddenCompany.getId());
        List<Long> filterOccupationIds = filters.path("occupations").findValues("id").stream().map(JsonNode::asLong).toList();
        assertThat(filterOccupationIds).contains(occupation.getId()).doesNotContain(hiddenOnlyOccupation.getId());

        // Single-item detail checks (BR-UC22-01, BR-UC22-03).
        JsonNode detail = send("GET", "/api/v1/jobs/" + openTodayJob.getId(), null, 200);
        assertThat(detail.path("company").has("taxCode")).isFalse();
        assertThat(detail.path("company").has("contactEmail")).isFalse();
        assertThat(detail.has("moderationStatus")).isFalse();
        send("GET", "/api/v1/jobs/" + expiredJob.getId(), null, 404);
        send("GET", "/api/v1/jobs/" + closedJob.getId(), null, 404);
        send("GET", "/api/v1/jobs/" + hiddenCompanyJob.getId(), null, 404);

        // Malformed ID returns 400 INVALID_JOB_ID for both guest and candidate.
        assertThat(send("GET", "/api/v1/jobs/abc", null, 400).path("error").asText()).isEqualTo("INVALID_JOB_ID");
        assertThat(send("GET", "/api/v1/jobs/abc", candA, 400).path("error").asText()).isEqualTo("INVALID_JOB_ID");
    }

    @Test
    void salaryFilterHandlesOpenEndedBoundsExcludesUndisclosedAndRejectsNonActiveStatus() throws Exception {
        // Complete range + open-ended ranges overlapping [18M, 40M] are included; undisclosed is excluded.
        JsonNode filtered = send("GET", "/api/v1/jobs?salaryMin=18000000&salaryMax=40000000&companyId=" + approvedCompany.getId(), null, 200);
        List<Long> ids = filtered.path("content").findValues("id").stream().map(JsonNode::asLong).toList();
        assertThat(ids).containsExactlyInAnyOrder(openTodayJob.getId(), minOnlyJob.getId(), maxOnlyJob.getId());

        // Min-only ("Từ 15M") matches salaryMin=20M, excluded by salaryMax=10M.
        List<Long> minMatchIds = send("GET", "/api/v1/jobs?salaryMin=20000000&companyId=" + approvedCompany.getId(), null, 200)
                .path("content").findValues("id").stream().map(JsonNode::asLong).toList();
        assertThat(minMatchIds).contains(minOnlyJob.getId(), openTodayJob.getId()).doesNotContain(undisclosedSalaryJob.getId());
        List<Long> minExcludeIds = send("GET", "/api/v1/jobs?salaryMax=10000000&companyId=" + approvedCompany.getId(), null, 200)
                .path("content").findValues("id").stream().map(JsonNode::asLong).toList();
        assertThat(minExcludeIds).doesNotContain(minOnlyJob.getId(), openTodayJob.getId(), undisclosedSalaryJob.getId());

        // Max-only ("Đến 30M") matches salaryMax=25M, excluded by salaryMin=35M.
        List<Long> maxMatchIds = send("GET", "/api/v1/jobs?salaryMax=25000000&companyId=" + approvedCompany.getId(), null, 200)
                .path("content").findValues("id").stream().map(JsonNode::asLong).toList();
        assertThat(maxMatchIds).contains(maxOnlyJob.getId(), openTodayJob.getId(), minOnlyJob.getId())
                .doesNotContain(undisclosedSalaryJob.getId());
        List<Long> maxExcludeIds = send("GET", "/api/v1/jobs?salaryMin=35000000&companyId=" + approvedCompany.getId(), null, 200)
                .path("content").findValues("id").stream().map(JsonNode::asLong).toList();
        assertThat(maxExcludeIds).contains(openTodayJob.getId(), minOnlyJob.getId())
                .doesNotContain(maxOnlyJob.getId(), undisclosedSalaryJob.getId());

        send("GET", "/api/v1/jobs?status=CLOSED", null, 400);
    }

    @Test
    void savedJobsHandlesConcurrencyRedactionIdorAndIdempotentDelete() throws Exception {
        // Concurrent duplicate saves must produce exactly one row.
        var executor = Executors.newFixedThreadPool(4);
        try {
            var tasks = List.of(
                    executor.submit(() -> send("POST", "/api/v1/profile/saved-jobs/" + openTodayJob.getId(), candA, 200)),
                    executor.submit(() -> send("POST", "/api/v1/profile/saved-jobs/" + openTodayJob.getId(), candA, 200)),
                    executor.submit(() -> send("POST", "/api/v1/profile/saved-jobs/" + openTodayJob.getId(), candA, 200)));
            for (var task : tasks) task.get(15, TimeUnit.SECONDS);
        } finally {
            executor.shutdownNow();
        }
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM saved_jobs WHERE user_id = ? AND job_posting_id = ?",
                Integer.class, candA.getId(), openTodayJob.getId());
        assertThat(count).isEqualTo(1);

        // IDOR isolation: candidate B sees empty list and deleting does not remove candidate A's bookmark.
        assertThat(send("GET", "/api/v1/profile/saved-jobs", candB, 200).isEmpty()).isTrue();
        send("DELETE", "/api/v1/profile/saved-jobs/" + openTodayJob.getId(), candB, 204);
        Integer survivedCount = jdbc.queryForObject(
                "SELECT COUNT(*) FROM saved_jobs WHERE user_id = ? AND job_posting_id = ?",
                Integer.class, candA.getId(), openTodayJob.getId());
        assertThat(survivedCount).isEqualTo(1);
        assertThat(send("GET", "/api/v1/profile/saved-jobs", candA, 200).size()).isEqualTo(1);

        // Withdraw (close) the saved job; saved list must redact content (P0-02).
        jdbc.update("UPDATE job_postings SET job_status = 'CLOSED' WHERE id = ?", openTodayJob.getId());
        JsonNode savedList = send("GET", "/api/v1/profile/saved-jobs", candA, 200);
        assertThat(savedList.size()).isEqualTo(1);
        JsonNode item = savedList.get(0);
        assertThat(item.path("available").asBoolean()).isFalse();
        assertThat(item.has("title")).isFalse();
        assertThat(item.has("companyName")).isFalse();
        assertThat(item.has("location")).isFalse();
        assertThat(item.has("salaryMin")).isFalse();
        assertThat(item.has("salaryMax")).isFalse();

        // Reopen / reapprove restores full saved-job payload.
        jdbc.update("UPDATE job_postings SET job_status = 'OPEN', moderation_status = 'APPROVED' WHERE id = ?", openTodayJob.getId());
        JsonNode restoredList = send("GET", "/api/v1/profile/saved-jobs", candA, 200);
        assertThat(restoredList.size()).isEqualTo(1);
        JsonNode restored = restoredList.get(0);
        assertThat(restored.path("available").asBoolean()).isTrue();
        assertThat(restored.path("title").asText()).isEqualTo(openTodayJob.getTitle());
        assertThat(restored.path("companyName").asText()).isEqualTo(approvedCompany.getName());
        assertThat(restored.path("location").asText()).isEqualTo(openTodayJob.getLocation());
        assertThat(restored.path("salaryMin").decimalValue()).isEqualByComparingTo(openTodayJob.getSalaryMin());
        assertThat(restored.path("salaryMax").decimalValue()).isEqualByComparingTo(openTodayJob.getSalaryMax());

        // Withdraw again so idempotent DELETE is also verified against an unavailable posting.
        jdbc.update("UPDATE job_postings SET job_status = 'CLOSED' WHERE id = ?", openTodayJob.getId());
        send("DELETE", "/api/v1/profile/saved-jobs/" + openTodayJob.getId(), candA, 204);
        send("DELETE", "/api/v1/profile/saved-jobs/" + openTodayJob.getId(), candA, 204);
    }

    @Test
    void skillDeletionIsBlockedWhenReferencedByJobPostingSkills() throws Exception {
        JsonNode res = send("DELETE", "/api/v1/admin/skills/" + skill.getId(), admin, 409);
        assertThat(res.path("error").asText()).isEqualTo("SKILL_IN_USE");
    }

    @Test
    void recommendationsDistinguishInsufficientProfileNoMatchAndSuccess() throws Exception {
        // Bio-only profile with default HYBRID must return INSUFFICIENT_PROFILE.
        CandidateProfile profile = new CandidateProfile(candA);
        profile.setBio("Passionate developer");
        profiles.saveAndFlush(profile);
        assertThat(send("GET", "/api/v1/jobs/recommended", candA, 200).path("status").asText())
                .isEqualTo("INSUFFICIENT_PROFILE");

        // Skill that matches no active posting produces NO_MATCH (Alternative 5a).
        UserSkill noMatchUs = new UserSkill();
        noMatchUs.setUser(candA);
        noMatchUs.setSkill(unmatchedSkill);
        noMatchUs.setProficiencyLevel("ADVANCED");
        userSkills.saveAndFlush(noMatchUs);
        assertThat(send("GET", "/api/v1/jobs/recommended", candA, 200).path("status").asText())
                .isEqualTo("NO_MATCH");

        // Adding matching skill produces SUCCESS with positive evidence.
        UserSkill us = new UserSkill();
        us.setUser(candA);
        us.setSkill(skill);
        us.setProficiencyLevel("ADVANCED");
        userSkills.saveAndFlush(us);
        JsonNode rec = send("GET", "/api/v1/jobs/recommended", candA, 200);
        assertThat(rec.path("status").asText()).isEqualTo("SUCCESS");
        assertThat(rec.path("items").findValues("jobId").stream().map(JsonNode::asLong).toList())
                .contains(openTodayJob.getId());

        // Open-ended salary preference transparently matches min-only & max-only jobs.
        profile.setExpectedSalaryMin(new BigDecimal("20000000"));
        profile.setExpectedSalaryMax(new BigDecimal("25000000"));
        profiles.saveAndFlush(profile);
        JsonNode salRec = send("GET", "/api/v1/jobs/recommended?limit=50", candA, 200);
        assertThat(salRec.path("status").asText()).isEqualTo("SUCCESS");
        List<Long> salJobIds = salRec.path("items").findValues("jobId").stream().map(JsonNode::asLong).toList();
        assertThat(salJobIds).contains(openTodayJob.getId(), minOnlyJob.getId(), maxOnlyJob.getId());
    }

    @Test
    void flywayUpgradeFromV11PreservesNonDemoRecordsAndModerationStatus() {
        String url = required("AUTH_TEST_DATABASE_URL");
        String user = required("AUTH_TEST_DATABASE_USER");
        String password = required("AUTH_TEST_DATABASE_PASSWORD");
        String schema = "jobs_upg_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        try {
            jdbc.execute("CREATE SCHEMA " + schema);
            var base = Flyway.configure().dataSource(url, user, password).schemas(schema);
            base.target("11").load().migrate();

            jdbc.update("INSERT INTO " + schema + ".companies "
                    + "(name, tax_code, industry, location, contact_email, is_demo, moderation_status) "
                    + "VALUES ('Real Upgrade Co', '9988776655', 'IT', 'TP. Hồ Chí Minh', 'real@example.invalid', FALSE, 'APPROVED')");
            Long realCompanyId = jdbc.queryForObject(
                    "SELECT id FROM " + schema + ".companies WHERE tax_code = '9988776655'", Long.class);
            jdbc.update("INSERT INTO " + schema + ".job_postings "
                    + "(company_id, title, location, work_mode, description, requirements, is_demo, moderation_status) "
                    + "VALUES (?, 'Real Pending Job', 'Hà Nội', 'ONSITE', 'Desc', 'Req', FALSE, 'PENDING')",
                    realCompanyId);

            var latest = Flyway.configure().dataSource(url, user, password).schemas(schema).load();
            assertThat(latest.migrate().migrationsExecuted).isGreaterThanOrEqualTo(1);
            latest.validate();

            var companyRow = jdbc.queryForMap(
                    "SELECT is_demo, moderation_status FROM " + schema + ".companies WHERE id = ?", realCompanyId);
            assertThat(companyRow.get("is_demo")).isEqualTo(false);
            assertThat(companyRow.get("moderation_status")).isEqualTo("APPROVED");

            var jobRow = jdbc.queryForMap(
                    "SELECT is_demo, moderation_status, job_status FROM " + schema + ".job_postings WHERE company_id = ?",
                    realCompanyId);
            assertThat(jobRow.get("is_demo")).isEqualTo(false);
            assertThat(jobRow.get("moderation_status")).isEqualTo("PENDING");
            assertThat(jobRow.get("job_status")).isEqualTo("OPEN");
        } finally {
            jdbc.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        }
    }

    private JsonNode send(String method, String path, User user, int expectedStatus) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .timeout(Duration.ofSeconds(15))
                .method(method, HttpRequest.BodyPublishers.noBody())
                .header("Accept", "application/json");
        if (user != null) {
            builder.header("Authorization", "Bearer " + tokens.generateToken(user));
        }
        HttpResponse<String> response = client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).as(method + " " + path + " -> " + response.body()).isEqualTo(expectedStatus);
        if (response.body() == null || response.body().isBlank()) {
            return mapper.createObjectNode();
        }
        return mapper.readTree(response.body());
    }

    private User createUser(Role role, String email) {
        User u = new User();
        u.setEmail(email);
        u.setFullName("Test User");
        u.setPasswordHash("$2a$12$abcdefghijklmnopqrstuvwxyz01234567890123456789012345");
        u.setRole(role);
        u.setActive(true);
        return users.saveAndFlush(u);
    }

    private CompanyEntity createCompany(String name, String industry, String status) {
        CompanyEntity c = new CompanyEntity();
        c.setName(name);
        c.setTaxCode("TAX-" + UUID.randomUUID().toString().replace("-", "").substring(0, 8)
                + "-" + companyTaxSeq.incrementAndGet());
        c.setIndustry(industry);
        c.setLocation("TP. Hồ Chí Minh");
        c.setContactEmail("hr@test.invalid");
        c.setDemo(true);
        c.setModerationStatus(status);
        return companies.saveAndFlush(c);
    }

    private JobPostingEntity createJob(CompanyEntity company, Occupation occ, String title,
                                       String location, String workMode, String exp,
                                       BigDecimal minSal, BigDecimal maxSal, LocalDate deadline,
                                       String jobStatus, String modStatus) {
        JobPostingEntity j = new JobPostingEntity();
        j.setCompany(company);
        j.setOccupation(occ);
        j.setTitle(title);
        j.setLocation(location);
        j.setWorkMode(workMode);
        j.setExperienceLevel(exp);
        j.setSalaryMin(minSal);
        j.setSalaryMax(maxSal);
        j.setDescription("Description for " + title);
        j.setRequirements("Requirements for " + title);
        j.setBenefits("Benefits for " + title);
        j.setApplicationDeadline(deadline);
        j.setJobStatus(jobStatus);
        j.setModerationStatus(modStatus);
        j.setDemo(true);
        return jobs.saveAndFlush(j);
    }
}
