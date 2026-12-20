package com.cnpm.careerrecommendation.module.recommendation;

import static org.assertj.core.api.Assertions.assertThat;

import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.repository.SkillRepository;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.entity.RecommendationLog;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.recommendation.dto.RecommendationResponse;
import com.cnpm.careerrecommendation.module.recommendation.service.RecommendationService;
import com.cnpm.careerrecommendation.repository.RecommendationLogRepository;
import com.cnpm.careerrecommendation.repository.UserSkillRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;

/**
 * Verifies that concurrent recommendation requests for the same candidate serialize history
 * deduplication via PESSIMISTIC_WRITE lock on the owner row and create at most one log entry.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(properties = "careerrec.activity.cleanup.enabled=false")
class RecommendationHistoryConcurrencyPostgresIT {

    private static final int CONCURRENT_THREADS = 4;

    @Autowired private RecommendationService recommendationService;
    @Autowired private UserRepository users;
    @Autowired private SkillRepository skills;
    @Autowired private UserSkillRepository userSkills;
    @Autowired private RecommendationLogRepository logs;

    private User candidate;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> required("AUTH_TEST_DATABASE_URL"));
        registry.add("spring.datasource.username", () -> required("AUTH_TEST_DATABASE_USER"));
        registry.add("spring.datasource.password", () -> required("AUTH_TEST_DATABASE_PASSWORD"));
        registry.add(
                "security.jwt.secret",
                () -> "recommendation-concurrency-it-only-key-123456789");
    }

    private static String required(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException(
                    "Set " + name + " to an isolated test PostgreSQL database (career_ci_test)");
        }
        return value;
    }

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        candidate = users.save(new User(
                "rec-conc-" + suffix + "@test.invalid",
                "unused-test-hash",
                "Concurrency Candidate",
                Role.ROLE_CANDIDATE));
        Skill javaSkill = skills.findByCode("SK-JAVA").orElseThrow();
        userSkills.save(new UserSkill(candidate, javaSkill, "ADVANCED", new BigDecimal("2.0")));
    }

    @AfterEach
    void tearDown() {
        if (candidate != null && candidate.getId() != null) {
            List<RecommendationLog> createdLogs = logs.findByUserId(candidate.getId());
            if (!createdLogs.isEmpty()) {
                logs.deleteAll(createdLogs);
            }
            List<UserSkill> claimed = userSkills.findByUserId(candidate.getId());
            if (!claimed.isEmpty()) {
                userSkills.deleteAll(claimed);
            }
            users.deleteById(candidate.getId());
        }
    }

    @Test
    void concurrentIdenticalRecommendationRunsCreateExactlyOneHistoryLog() throws Exception {
        CountDownLatch ready = new CountDownLatch(CONCURRENT_THREADS);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(CONCURRENT_THREADS);
        try {
            List<Future<List<RecommendationResponse>>> futures = new ArrayList<>(CONCURRENT_THREADS);
            Long candidateId = candidate.getId();
            for (int i = 0; i < CONCURRENT_THREADS; i++) {
                futures.add(pool.submit(() -> {
                    ready.countDown();
                    if (!start.await(10, TimeUnit.SECONDS)) {
                        throw new IllegalStateException("Timed out waiting for concurrent start barrier");
                    }
                    return recommendationService.getRecommendations(candidateId, 5);
                }));
            }

            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();

            List<RecommendationResponse> baseline = null;
            for (Future<List<RecommendationResponse>> future : futures) {
                List<RecommendationResponse> response = future.get(30, TimeUnit.SECONDS);
                assertThat(response).isNotEmpty();
                if (baseline == null) {
                    baseline = response;
                } else {
                    assertThat(response).isEqualTo(baseline);
                }
            }

            List<RecommendationLog> storedLogs = logs.findByUserId(candidateId);
            assertThat(storedLogs).hasSize(1);
        } finally {
            pool.shutdownNow();
        }
    }
}
