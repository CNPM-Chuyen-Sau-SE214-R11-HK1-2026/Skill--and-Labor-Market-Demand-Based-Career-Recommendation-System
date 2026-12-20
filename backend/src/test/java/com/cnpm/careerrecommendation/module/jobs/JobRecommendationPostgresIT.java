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
import com.cnpm.careerrecommendation.module.profile.entity.SavedOccupation;
import com.cnpm.careerrecommendation.module.profile.repository.SavedOccupationRepository;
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
import java.util.concurrent.atomic.AtomicInteger;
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
 * PostgreSQL 16 integration suite for UC-23 job recommendations (RC-04):
 * security (401/403/200, cross-candidate isolation), visibility & Asia/Ho_Chi_Minh deadlines,
 * all 4 statuses (INSUFFICIENT_PROFILE, NO_ACTIVE_JOBS, NO_MATCH, SUCCESS), RC-01 preference
 * scoring, RC-03 skillCapApplied, deterministic tie-breaking, and limit boundaries (0/1/50/51).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@TestPropertySource(properties = "careerrec.activity.cleanup.enabled=false")
class JobRecommendationPostgresIT {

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
    @Autowired SavedOccupationRepository savedOccupations;
    @Autowired JwtTokenProvider tokens;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;

    String suffix;
    User candA;
    User candB;
    User candNoMatch;
    User admin;
    CompanyEntity approvedCompany;
    CompanyEntity hiddenCompany;
    Occupation occupation;
    Skill matchedSkill;
    Skill unmatchedSkill;
    JobPostingEntity eligibleCompleteJob;
    JobPostingEntity eligibleSparseJob;
    JobPostingEntity tiedScoreOlderJob;
    JobPostingEntity tiedScoreNewerJob;
    JobPostingEntity expiredJob;
    JobPostingEntity closedJob;
    JobPostingEntity pendingJob;
    JobPostingEntity hiddenCompanyJob;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> required("AUTH_TEST_DATABASE_URL"));
        registry.add("spring.datasource.username", () -> required("AUTH_TEST_DATABASE_USER"));
        registry.add("spring.datasource.password", () -> required("AUTH_TEST_DATABASE_PASSWORD"));
        registry.add("spring.datasource.hikari.maximum-pool-size", () -> "4");
        registry.add("security.jwt.secret", () -> "job-recommendations-uc23-it-secret-1234567890");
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
        suffix = UUID.randomUUID().toString().substring(0, 8);

        candA = createUser(Role.ROLE_CANDIDATE, "recA-" + suffix + "@test.invalid");
        candB = createUser(Role.ROLE_CANDIDATE, "recB-" + suffix + "@test.invalid");
        candNoMatch = createUser(Role.ROLE_CANDIDATE, "recN-" + suffix + "@test.invalid");
        admin = createUser(Role.ROLE_ADMIN, "recAdm-" + suffix + "@test.invalid");

        occupation = occupations.saveAndFlush(
                new Occupation("REC-OCC-" + suffix, "Rec Role " + suffix, "REC-IND-" + suffix, null));
        matchedSkill = createSkill("REC-SK-" + suffix, "Rec Skill " + suffix);
        unmatchedSkill = createSkill("REC-NO-" + suffix, "Rec NoMatch " + suffix);

        approvedCompany = createCompany("Rec Approved Co " + suffix, "REC-IND-" + suffix, "APPROVED");
        hiddenCompany = createCompany("Rec Hidden Co " + suffix, "REC-IND-" + suffix, "HIDDEN");

        // Unique location token keeps fixture scoring isolated from seeded demo postings.
        String uniqueLoc = "LocRec-" + suffix;

        // Complete job matching 3/4 declared preferences (location, workMode, salary) + mismatch experience (INTERN vs MID)
        eligibleCompleteJob = createJob(approvedCompany, occupation, "Rec Complete " + suffix,
                uniqueLoc, "ONSITE", "INTERN",
                new BigDecimal("22000000"), new BigDecimal("32000000"), today, "OPEN", "APPROVED");
        // Sparse job matching 1/4 declared preferences (location only; workMode is NOT NULL in DB so REMOTE
        // mismatches ONSITE -> 0 pts, salary/level are null -> 0 pts -> RC-01 = 25.0)
        eligibleSparseJob = createJob(approvedCompany, occupation, "Rec Sparse " + suffix,
                uniqueLoc, "REMOTE", null, null, null, today.plusDays(10), "OPEN", "APPROVED");
        // Two jobs with identical skill match for deterministic created_at DESC tie-breaking
        tiedScoreOlderJob = createJob(approvedCompany, occupation, "Rec Tie Older " + suffix,
                "OtherLoc-" + suffix, "ONSITE", "MID", null, null, today.plusDays(5), "OPEN", "APPROVED");
        tiedScoreNewerJob = createJob(approvedCompany, occupation, "Rec Tie Newer " + suffix,
                "OtherLoc-" + suffix, "ONSITE", "MID", null, null, today.plusDays(5), "OPEN", "APPROVED");

        // Ineligible postings (Asia/Ho_Chi_Minh yesterday, CLOSED, PENDING, HIDDEN company)
        expiredJob = createJob(approvedCompany, occupation, "Rec Expired " + suffix,
                uniqueLoc, "ONSITE", "MID", new BigDecimal("22000000"), new BigDecimal("32000000"),
                today.minusDays(1), "OPEN", "APPROVED");
        closedJob = createJob(approvedCompany, occupation, "Rec Closed " + suffix,
                uniqueLoc, "ONSITE", "MID", new BigDecimal("22000000"), new BigDecimal("32000000"),
                today.plusDays(10), "CLOSED", "APPROVED");
        pendingJob = createJob(approvedCompany, occupation, "Rec Pending " + suffix,
                uniqueLoc, "ONSITE", "MID", new BigDecimal("22000000"), new BigDecimal("32000000"),
                today.plusDays(10), "OPEN", "PENDING");
        hiddenCompanyJob = createJob(hiddenCompany, occupation, "Rec Hidden Co " + suffix,
                uniqueLoc, "ONSITE", "MID", new BigDecimal("22000000"), new BigDecimal("32000000"),
                today.plusDays(10), "OPEN", "APPROVED");

        jobSkills.saveAndFlush(new JobPostingSkill(tiedScoreOlderJob, matchedSkill, true));
        jobSkills.saveAndFlush(new JobPostingSkill(tiedScoreNewerJob, matchedSkill, true));
        jobSkills.saveAndFlush(new JobPostingSkill(expiredJob, matchedSkill, true));
        jobSkills.saveAndFlush(new JobPostingSkill(closedJob, matchedSkill, true));
        jobSkills.saveAndFlush(new JobPostingSkill(pendingJob, matchedSkill, true));
        jobSkills.saveAndFlush(new JobPostingSkill(hiddenCompanyJob, matchedSkill, true));

        jdbc.update("UPDATE job_postings SET created_at = '2026-12-20T01:00:00Z' WHERE id = ?", tiedScoreOlderJob.getId());
        jdbc.update("UPDATE job_postings SET created_at = '2026-12-20T02:00:00Z' WHERE id = ?", tiedScoreNewerJob.getId());
    }

    @AfterEach
    void tearDown() {
        for (JobPostingEntity job : List.of(
                eligibleCompleteJob, eligibleSparseJob, tiedScoreOlderJob, tiedScoreNewerJob,
                expiredJob, closedJob, pendingJob, hiddenCompanyJob)) {
            if (job != null && job.getId() != null) {
                jdbc.update("DELETE FROM job_posting_skills WHERE job_posting_id = ?", job.getId());
                jobs.deleteById(job.getId());
            }
        }
        if (approvedCompany != null && approvedCompany.getId() != null) companies.deleteById(approvedCompany.getId());
        if (hiddenCompany != null && hiddenCompany.getId() != null) companies.deleteById(hiddenCompany.getId());
        for (User u : List.of(candA, candB, candNoMatch, admin)) {
            if (u != null && u.getId() != null) {
                jdbc.update("DELETE FROM saved_occupations WHERE user_id = ?", u.getId());
                jdbc.update("DELETE FROM candidate_profiles WHERE user_id = ?", u.getId());
                jdbc.update("DELETE FROM user_skills WHERE user_id = ?", u.getId());
                users.deleteById(u.getId());
            }
        }
        if (matchedSkill != null && matchedSkill.getId() != null) skills.deleteById(matchedSkill.getId());
        if (unmatchedSkill != null && unmatchedSkill.getId() != null) skills.deleteById(unmatchedSkill.getId());
        if (occupation != null && occupation.getId() != null) occupations.deleteById(occupation.getId());
    }

    @Test
    void enforcesSecurityRolesAndCrossCandidateIsolation() throws Exception {
        // Guest -> 401, Admin -> 403, Candidate -> 200
        send("GET", "/api/v1/jobs/recommended", null, 401);
        send("GET", "/api/v1/jobs/recommended", admin, 403);

        // Give Candidate A rich profile + saved occupation + skill
        CandidateProfile profA = new CandidateProfile(candA);
        profA.setPreferredLocation("LocRec-" + suffix);
        profA.setPreferredWorkMode("ONSITE");
        profA.setExpectedSalaryMin(new BigDecimal("20000000"));
        profA.setYearsOfExperience(new BigDecimal("3.0"));
        profiles.saveAndFlush(profA);
        savedOccupations.saveAndFlush(new SavedOccupation(candA, occupation));
        addUserSkill(candA, matchedSkill);

        // Candidate A receives SUCCESS; Candidate B (empty profile) receives INSUFFICIENT_PROFILE
        assertThat(send("GET", "/api/v1/jobs/recommended", candA, 200).path("status").asText())
                .isEqualTo("SUCCESS");
        JsonNode resB = send("GET", "/api/v1/jobs/recommended", candB, 200);
        assertThat(resB.path("status").asText()).isEqualTo("INSUFFICIENT_PROFILE");
        assertThat(resB.path("items")).isEmpty();
    }

    @Test
    void verifiesRc01Rc03EligibilityTieBreakingAndLimitBoundaries() throws Exception {
        // Candidate A: 4 explicit preferences, NO skills -> triggers RC-01 & RC-03 (skillCapApplied=true)
        CandidateProfile profA = new CandidateProfile(candA);
        profA.setPreferredLocation("LocRec-" + suffix);
        profA.setPreferredWorkMode("ONSITE");
        profA.setExpectedSalaryMin(new BigDecimal("20000000"));
        profA.setYearsOfExperience(new BigDecimal("3.0"));
        profiles.saveAndFlush(profA);

        JsonNode prefRes = send("GET", "/api/v1/jobs/recommended?limit=50", candA, 200);
        assertThat(prefRes.path("status").asText()).isEqualTo("SUCCESS");
        List<Long> returnedIds = prefRes.path("items").findValues("jobId").stream().map(JsonNode::asLong).toList();
        assertThat(returnedIds).contains(eligibleCompleteJob.getId(), eligibleSparseJob.getId());
        assertThat(returnedIds).doesNotContain(
                expiredJob.getId(), closedJob.getId(), pendingJob.getId(), hiddenCompanyJob.getId());

        JsonNode completeItem = findItem(prefRes, eligibleCompleteJob.getId());
        JsonNode sparseItem = findItem(prefRes, eligibleSparseJob.getId());
        assertThat(completeItem.path("scoreBreakdown").path("preferenceMatchPct").asDouble()).isEqualTo(75.0);
        assertThat(completeItem.path("scoreBreakdown").path("skillCapApplied").asBoolean()).isTrue();
        assertThat(sparseItem.path("scoreBreakdown").path("preferenceMatchPct").asDouble()).isEqualTo(25.0);
        assertThat(sparseItem.path("scoreBreakdown").path("skillCapApplied").asBoolean()).isTrue();

        // Limit boundaries: 0 -> 400, 1 -> 200 (1 item), 50 -> 200, 51 -> 400
        assertThat(send("GET", "/api/v1/jobs/recommended?limit=0", candA, 400).path("error").asText())
                .isEqualTo("INVALID_LIMIT");
        assertThat(send("GET", "/api/v1/jobs/recommended?limit=1", candA, 200).path("items").size()).isEqualTo(1);
        assertThat(send("GET", "/api/v1/jobs/recommended?limit=51", candA, 400).path("error").asText())
                .isEqualTo("INVALID_LIMIT");

        // Tie-breaking: Candidate B with only matchedSkill ranks newer tied job ahead of older deterministically
        addUserSkill(candB, matchedSkill);
        JsonNode tieRun1 = send("GET", "/api/v1/jobs/recommended?limit=50", candB, 200);
        JsonNode tieRun2 = send("GET", "/api/v1/jobs/recommended?limit=50", candB, 200);
        List<Long> tieIds1 = tieRun1.path("items").findValues("jobId").stream().map(JsonNode::asLong).toList();
        List<Long> tieIds2 = tieRun2.path("items").findValues("jobId").stream().map(JsonNode::asLong).toList();
        assertThat(tieIds1).containsExactlyElementsOf(tieIds2);
        assertThat(tieIds1.indexOf(tiedScoreNewerJob.getId()))
                .isLessThan(tieIds1.indexOf(tiedScoreOlderJob.getId()));
        assertThat(findItem(tieRun1, tiedScoreNewerJob.getId())
                .path("scoreBreakdown").path("skillCapApplied").asBoolean()).isFalse();
    }

    @Test
    void distinguishesNoMatchAndNoActiveJobsStatuses() throws Exception {
        addUserSkill(candNoMatch, unmatchedSkill);
        assertThat(send("GET", "/api/v1/jobs/recommended", candNoMatch, 200).path("status").asText())
                .isEqualTo("NO_MATCH");

        List<Long> openIds = jdbc.queryForList(
                "SELECT id FROM job_postings WHERE job_status = 'OPEN'", Long.class);
        try {
            jdbc.update("UPDATE job_postings SET job_status = 'CLOSED' WHERE job_status = 'OPEN'");
            JsonNode emptyRes = send("GET", "/api/v1/jobs/recommended", candNoMatch, 200);
            assertThat(emptyRes.path("status").asText()).isEqualTo("NO_ACTIVE_JOBS");
            assertThat(emptyRes.path("items")).isEmpty();
        } finally {
            for (Long id : openIds) {
                jdbc.update("UPDATE job_postings SET job_status = 'OPEN' WHERE id = ?", id);
            }
        }
    }

    private JsonNode findItem(JsonNode response, long jobId) {
        for (JsonNode item : response.path("items")) {
            if (item.path("jobId").asLong() == jobId) {
                return item;
            }
        }
        throw new AssertionError("Missing jobId " + jobId + " in " + response);
    }

    private void addUserSkill(User user, Skill skill) {
        UserSkill us = new UserSkill();
        us.setUser(user);
        us.setSkill(skill);
        us.setProficiencyLevel("ADVANCED");
        userSkills.saveAndFlush(us);
    }

    private Skill createSkill(String code, String name) {
        Skill s = new Skill();
        s.setCode(code);
        s.setName(name);
        return skills.saveAndFlush(s);
    }

    private User createUser(Role role, String email) {
        User u = new User();
        u.setEmail(email);
        u.setFullName("Rec IT User");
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
                                       BigDecimal minSal, BigDecimal maxSal,
                                       LocalDate deadline, String jobStatus, String modStatus) {
        JobPostingEntity j = new JobPostingEntity();
        j.setCompany(company);
        j.setOccupation(occ);
        j.setTitle(title);
        j.setLocation(location);
        j.setWorkMode(workMode);
        j.setExperienceLevel(exp);
        j.setSalaryMin(minSal);
        j.setSalaryMax(maxSal);
        j.setDescription("Desc " + title);
        j.setRequirements("Req " + title);
        j.setBenefits("Benefits " + title);
        j.setApplicationDeadline(deadline);
        j.setJobStatus(jobStatus);
        j.setModerationStatus(modStatus);
        j.setDemo(true);
        return jobs.saveAndFlush(j);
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
        return response.body() == null || response.body().isBlank()
                ? mapper.createObjectNode()
                : mapper.readTree(response.body());
    }
}
