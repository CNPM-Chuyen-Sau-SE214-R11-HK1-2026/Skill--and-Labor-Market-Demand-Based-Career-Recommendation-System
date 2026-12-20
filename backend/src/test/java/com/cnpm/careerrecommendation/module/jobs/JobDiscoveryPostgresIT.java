package com.cnpm.careerrecommendation.module.jobs;

import static org.assertj.core.api.Assertions.assertThat;

import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.repository.CompanyRepository;
import com.cnpm.careerrecommendation.common.repository.JobPostingRepository;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.common.security.JwtTokenProvider;
import com.cnpm.careerrecommendation.config.ClockConfig;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.repository.OccupationRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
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
 * PostgreSQL 16 integration suite for UC-21/UC-22 search combinations, open-ended salary ranges,
 * deterministic pagination, DISTINCT filter projections, visibility policy, and detail privacy.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
@TestPropertySource(properties = "careerrec.activity.cleanup.enabled=false")
class JobDiscoveryPostgresIT {

    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final AtomicInteger companyTaxSeq = new AtomicInteger();

    @LocalServerPort int port;
    @Autowired UserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired JobPostingRepository jobs;
    @Autowired OccupationRepository occupations;
    @Autowired JwtTokenProvider tokens;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;

    String suffix;
    User candidate;
    CompanyEntity approvedCompany;
    CompanyEntity hiddenCompany;
    Occupation mainOccupation;
    Occupation occIndustryOnly;
    Occupation hiddenOnlyOccupation;
    JobPostingEntity completeSalaryJob;
    JobPostingEntity minOnlyJob;
    JobPostingEntity maxOnlyJob;
    JobPostingEntity undisclosedJob;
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
        registry.add("security.jwt.secret", () -> "job-discovery-uc21-22-it-secret-1234567890");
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

        candidate = new User();
        candidate.setEmail("disc-" + suffix + "@test.invalid");
        candidate.setFullName("Discovery Tester");
        candidate.setPasswordHash("$2a$12$abcdefghijklmnopqrstuvwxyz01234567890123456789012345");
        candidate.setRole(Role.ROLE_CANDIDATE);
        candidate.setActive(true);
        candidate = users.saveAndFlush(candidate);

        mainOccupation = occupations.saveAndFlush(
                new Occupation("DISC-M-" + suffix, "Main Role " + suffix, "COMP-IND-" + suffix, null));
        occIndustryOnly = occupations.saveAndFlush(
                new Occupation("DISC-O-" + suffix, "OccInd Role " + suffix, "OCC-IND-" + suffix, null));
        hiddenOnlyOccupation = occupations.saveAndFlush(
                new Occupation("DISC-H-" + suffix, "Hidden Role " + suffix, "HID-IND-" + suffix, null));

        approvedCompany = createCompany("Alpha Discovery Co " + suffix, "COMP-IND-" + suffix, "APPROVED");
        hiddenCompany = createCompany("Hidden Discovery Co " + suffix, "HID-IND-" + suffix, "HIDDEN");

        completeSalaryJob = createJob(approvedCompany, mainOccupation, "Complete Java " + suffix,
                "TP. Hồ Chí Minh", "REMOTE", "MID",
                new BigDecimal("20000000"), new BigDecimal("35000000"),
                "Spring desc-" + suffix, "Postgres req-" + suffix, today, "OPEN", "APPROVED");
        minOnlyJob = createJob(approvedCompany, mainOccupation, "MinOnly Kotlin " + suffix,
                "TP. Hồ Chí Minh", "HYBRID", "SENIOR",
                new BigDecimal("15000000"), null,
                "MinOnly desc-" + suffix, "Kotlin req-" + suffix, today.plusDays(10), "OPEN", "APPROVED");
        maxOnlyJob = createJob(approvedCompany, occIndustryOnly, "MaxOnly Go " + suffix,
                "Hà Nội", "ONSITE", "JUNIOR",
                null, new BigDecimal("30000000"),
                "MaxOnly desc-" + suffix, "Go req-" + suffix, today.plusDays(10), "OPEN", "APPROVED");
        undisclosedJob = createJob(approvedCompany, mainOccupation, "Undisclosed Role " + suffix,
                "Cần Thơ", "REMOTE", "FRESHER",
                null, null,
                "Undisclosed desc-" + suffix, "Entry req-" + suffix, null, "OPEN", "APPROVED");

        // Ineligible records must stay invisible everywhere (including /filters and legacy endpoint)
        expiredJob = createJob(approvedCompany, mainOccupation, "Expired Role " + suffix,
                "LocExp-" + suffix, "REMOTE", "LEAD",
                new BigDecimal("25000000"), new BigDecimal("40000000"),
                "Expired desc", "Expired req", today.minusDays(1), "OPEN", "APPROVED");
        closedJob = createJob(approvedCompany, mainOccupation, "Closed Role " + suffix,
                "LocClosed-" + suffix, "REMOTE", "LEAD",
                new BigDecimal("25000000"), new BigDecimal("40000000"),
                "Closed desc", "Closed req", today.plusDays(10), "CLOSED", "APPROVED");
        pendingJob = createJob(approvedCompany, mainOccupation, "Pending Role " + suffix,
                "LocPending-" + suffix, "REMOTE", "LEAD",
                new BigDecimal("25000000"), new BigDecimal("40000000"),
                "Pending desc", "Pending req", today.plusDays(10), "OPEN", "PENDING");
        hiddenCompanyJob = createJob(hiddenCompany, hiddenOnlyOccupation, "Hidden Co Role " + suffix,
                "LocHidden-" + suffix, "REMOTE", "LEAD",
                new BigDecimal("25000000"), new BigDecimal("40000000"),
                "Hidden desc", "Hidden req", today.plusDays(10), "OPEN", "APPROVED");

        // Explicit timestamps for deterministic pagination ordering (newest first)
        jdbc.update("UPDATE job_postings SET created_at = '2026-12-20T01:00:00Z' WHERE id = ?", undisclosedJob.getId());
        jdbc.update("UPDATE job_postings SET created_at = '2026-12-20T02:00:00Z' WHERE id = ?", maxOnlyJob.getId());
        jdbc.update("UPDATE job_postings SET created_at = '2026-12-20T03:00:00Z' WHERE id = ?", minOnlyJob.getId());
        jdbc.update("UPDATE job_postings SET created_at = '2026-12-20T04:00:00Z' WHERE id = ?", completeSalaryJob.getId());
    }

    @AfterEach
    void tearDown() {
        for (JobPostingEntity job : List.of(
                completeSalaryJob, minOnlyJob, maxOnlyJob, undisclosedJob,
                expiredJob, closedJob, pendingJob, hiddenCompanyJob)) {
            if (job != null && job.getId() != null) {
                jobs.deleteById(job.getId());
            }
        }
        if (approvedCompany != null && approvedCompany.getId() != null) companies.deleteById(approvedCompany.getId());
        if (hiddenCompany != null && hiddenCompany.getId() != null) companies.deleteById(hiddenCompany.getId());
        if (candidate != null && candidate.getId() != null) users.deleteById(candidate.getId());
        for (Occupation occ : List.of(mainOccupation, occIndustryOnly, hiddenOnlyOccupation)) {
            if (occ != null && occ.getId() != null) occupations.deleteById(occ.getId());
        }
    }

    @Test
    void visibilityAndNullSafeSearchMatchAcrossNewAndLegacyEndpoints() throws Exception {
        // All-null parameters must succeed on PostgreSQL (no lower(bytea) error).
        List<Long> allVisible = ids(send("GET", "/api/v1/jobs?size=50", null, 200));
        assertThat(allVisible).contains(
                completeSalaryJob.getId(), minOnlyJob.getId(), maxOnlyJob.getId(), undisclosedJob.getId());
        assertThat(allVisible).doesNotContain(
                expiredJob.getId(), closedJob.getId(), pendingJob.getId(), hiddenCompanyJob.getId());

        // Legacy public recruitment endpoint applies the exact same visibility predicate.
        JsonNode legacy = send("GET", "/api/v1/public/recruitment/jobs", null, 200);
        List<Long> legacyIds = legacy.findValues("id").stream().map(JsonNode::asLong).toList();
        assertThat(legacyIds).contains(
                completeSalaryJob.getId(), minOnlyJob.getId(), maxOnlyJob.getId(), undisclosedJob.getId());
        assertThat(legacyIds).doesNotContain(
                expiredJob.getId(), closedJob.getId(), pendingJob.getId(), hiddenCompanyJob.getId());

        // Public detail hides private company/moderation fields and returns 400 INVALID_JOB_ID for malformed IDs.
        JsonNode detail = send("GET", "/api/v1/jobs/" + completeSalaryJob.getId(), null, 200);
        assertThat(detail.path("company").has("taxCode")).isFalse();
        assertThat(detail.path("company").has("contactEmail")).isFalse();
        assertThat(detail.has("moderationStatus")).isFalse();
        send("GET", "/api/v1/jobs/" + expiredJob.getId(), null, 404);
        send("GET", "/api/v1/jobs/" + closedJob.getId(), null, 404);
        send("GET", "/api/v1/jobs/" + pendingJob.getId(), null, 404);
        send("GET", "/api/v1/jobs/" + hiddenCompanyJob.getId(), null, 404);
        assertThat(send("GET", "/api/v1/jobs/abc", null, 400).path("error").asText()).isEqualTo("INVALID_JOB_ID");
        assertThat(send("GET", "/api/v1/jobs/abc", candidate, 400).path("error").asText()).isEqualTo("INVALID_JOB_ID");
    }

    @Test
    void multiFilterCombinationsAndOpenEndedSalaryRangesExecuteCorrectlyOnPostgres() throws Exception {
        long cId = approvedCompany.getId();

        // Keyword matches title, company name, description, and requirements.
        assertThat(ids(send("GET", "/api/v1/jobs?keyword=" + enc("Spring desc-" + suffix), null, 200)))
                .containsExactly(completeSalaryJob.getId());
        assertThat(ids(send("GET", "/api/v1/jobs?keyword=" + enc("Kotlin req-" + suffix), null, 200)))
                .containsExactly(minOnlyJob.getId());
        assertThat(ids(send("GET", "/api/v1/jobs?keyword=" + enc(approvedCompany.getName()), null, 200)))
                .containsExactly(completeSalaryJob.getId(), minOnlyJob.getId(), maxOnlyJob.getId(), undisclosedJob.getId());

        // Occupation, industry (both company & occupation), location, workMode, experienceLevel, status.
        assertThat(ids(send("GET", "/api/v1/jobs?occupationId=" + occIndustryOnly.getId(), null, 200)))
                .containsExactly(maxOnlyJob.getId());
        assertThat(ids(send("GET", "/api/v1/jobs?industry=" + enc("OCC-IND-" + suffix), null, 200)))
                .containsExactly(maxOnlyJob.getId());
        assertThat(ids(send("GET", "/api/v1/jobs?companyId=" + cId + "&location=" + enc("Hà Nội"), null, 200)))
                .containsExactly(maxOnlyJob.getId());
        assertThat(ids(send("GET", "/api/v1/jobs?companyId=" + cId + "&workMode=remote&experienceLevel=mid", null, 200)))
                .containsExactly(completeSalaryJob.getId());
        assertThat(ids(send("GET", "/api/v1/jobs?companyId=" + cId + "&status=ACTIVE", null, 200)))
                .containsExactly(completeSalaryJob.getId(), minOnlyJob.getId(), maxOnlyJob.getId(), undisclosedJob.getId());
        send("GET", "/api/v1/jobs?status=CLOSED", null, 400);

        // Open-ended and complete salary range combinations; undisclosed excluded.
        assertThat(ids(send("GET", "/api/v1/jobs?companyId=" + cId + "&salaryMin=18000000&salaryMax=40000000", null, 200)))
                .containsExactly(completeSalaryJob.getId(), minOnlyJob.getId(), maxOnlyJob.getId());
        // Max-only ("Đến 30M" = (-∞, 30M]) overlaps salaryMax=10M; min-only/complete/undisclosed are excluded.
        assertThat(ids(send("GET", "/api/v1/jobs?companyId=" + cId + "&salaryMax=10000000", null, 200)))
                .containsExactly(maxOnlyJob.getId());
        assertThat(ids(send("GET", "/api/v1/jobs?companyId=" + cId + "&salaryMin=35000000", null, 200)))
                .containsExactly(completeSalaryJob.getId(), minOnlyJob.getId());
        assertThat(ids(send("GET", "/api/v1/jobs?companyId=" + cId + "&salaryMin=20000000&salaryMax=25000000", null, 200)))
                .containsExactly(completeSalaryJob.getId(), minOnlyJob.getId(), maxOnlyJob.getId());
    }

    @Test
    void paginationIsDeterministicAndDistinctFilterProjectionsExcludeIneligibleMetadata() throws Exception {
        long cId = approvedCompany.getId();
        JsonNode page0 = send("GET", "/api/v1/jobs?companyId=" + cId + "&page=0&size=2", null, 200);
        JsonNode page1 = send("GET", "/api/v1/jobs?companyId=" + cId + "&page=1&size=2", null, 200);

        assertThat(page0.path("totalElements").asLong()).isEqualTo(4L);
        assertThat(page0.path("totalPages").asInt()).isEqualTo(2);
        assertThat(ids(page0)).containsExactly(completeSalaryJob.getId(), minOnlyJob.getId());
        assertThat(ids(page1)).containsExactly(maxOnlyJob.getId(), undisclosedJob.getId());

        JsonNode filters = send("GET", "/api/v1/jobs/filters", null, 200);
        assertThat(filters.path("companies").findValues("id").stream().map(JsonNode::asLong).toList())
                .contains(approvedCompany.getId())
                .doesNotContain(hiddenCompany.getId());
        assertThat(filters.path("occupations").findValues("id").stream().map(JsonNode::asLong).toList())
                .contains(mainOccupation.getId(), occIndustryOnly.getId())
                .doesNotContain(hiddenOnlyOccupation.getId());
        List<String> industries = toStrings(filters.path("industries"));
        assertThat(industries).contains("COMP-IND-" + suffix, "OCC-IND-" + suffix)
                .doesNotContain("HID-IND-" + suffix);
        List<String> locations = toStrings(filters.path("locations"));
        assertThat(locations).contains("TP. Hồ Chí Minh", "Hà Nội", "Cần Thơ")
                .doesNotContain("LocExp-" + suffix, "LocClosed-" + suffix, "LocPending-" + suffix, "LocHidden-" + suffix);
        assertThat(toStrings(filters.path("workModes"))).containsExactly("REMOTE", "HYBRID", "ONSITE");
        assertThat(toStrings(filters.path("experienceLevels")))
                .contains("FRESHER", "JUNIOR", "MID", "SENIOR");
    }

    private List<Long> ids(JsonNode page) {
        return page.path("content").findValues("id").stream().map(JsonNode::asLong).toList();
    }

    private List<String> toStrings(JsonNode array) {
        List<String> out = new ArrayList<>();
        for (JsonNode n : array) {
            out.add(n.asText());
        }
        return out;
    }

    private String enc(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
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
                                       String description, String requirements,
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
        j.setDescription(description);
        j.setRequirements(requirements);
        j.setBenefits("Benefits for " + title);
        j.setApplicationDeadline(deadline);
        j.setJobStatus(jobStatus);
        j.setModerationStatus(modStatus);
        j.setDemo(true);
        return jobs.saveAndFlush(j);
    }
}
