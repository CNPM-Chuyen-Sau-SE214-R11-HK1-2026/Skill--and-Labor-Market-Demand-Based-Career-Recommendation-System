package com.cnpm.careerrecommendation.module.recommendation;

import static org.assertj.core.api.Assertions.assertThat;

import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.entity.OccupationGroup;
import com.cnpm.careerrecommendation.entity.OccupationSkill;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.recommendation.dto.RecommendationResponse;
import com.cnpm.careerrecommendation.module.recommendation.service.RecommendationService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;

/** Characterizes the unoptimized service; fixture writes and audit logs roll back after the test. */
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
      "spring.jpa.properties.hibernate.generate_statistics=true",
      "spring.jpa.properties.hibernate.cache.use_second_level_cache=false",
      "spring.jpa.properties.hibernate.cache.use_query_cache=false",
      "logging.level.org.hibernate.stat=OFF",
      "logging.level.org.hibernate.engine.internal.StatisticalLoggingSessionEventListener=OFF"
    })
@Transactional
class RecommendationQueryCountPostgresIT {

  private static final int FIXTURE_OCCUPATIONS = 20;
  private static final int FIXTURE_GROUPS = 5;
  private static final long CURRENT_STATEMENT_COUNT = 11;

  @Autowired private EntityManager entityManager;
  @Autowired private EntityManagerFactory entityManagerFactory;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private RecommendationService service;

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", () -> required("AUTH_TEST_DATABASE_URL"));
    registry.add("spring.datasource.username", () -> required("AUTH_TEST_DATABASE_USER"));
    registry.add("spring.datasource.password", () -> required("AUTH_TEST_DATABASE_PASSWORD"));
    registry.add("security.jwt.secret", () -> "recommendation-query-count-it-only-key-123456789");
  }

  private static String required(String name) {
    String value = System.getenv(name);
    if (value == null || value.isBlank()) {
      throw new IllegalStateException("Set " + name + " to an isolated test PostgreSQL database");
    }
    return value;
  }

  @Test
  void recordsCurrentTopTenStatementCountWithTwentyOccupationsAcrossFiveGroups() {
    String suffix = UUID.randomUUID().toString().substring(0, 8);
    User candidate =
        new User(
            "rec-count-" + suffix + "@test.invalid",
            "unused-test-hash",
            "Query count",
            Role.ROLE_CANDIDATE);
    entityManager.persist(candidate);
    Skill skill = new Skill("REC-COUNT-" + suffix, "Query count skill", Skill.TYPE_TECHNICAL, null);
    entityManager.persist(skill);
    entityManager.persist(new UserSkill(candidate, skill, "ADVANCED", BigDecimal.ONE));

    List<OccupationGroup> groups = new ArrayList<>();
    for (int i = 0; i < FIXTURE_GROUPS; i++) {
      OccupationGroup group =
          new OccupationGroup("REC-CG-" + suffix + "-" + i, "Query count group " + i, "IT fixture");
      entityManager.persist(group);
      groups.add(group);
    }
    List<Long> fixtureIds = new ArrayList<>();
    for (int i = 0; i < FIXTURE_OCCUPATIONS; i++) {
      Occupation occupation =
          new Occupation(
              "REC-CO-" + suffix + "-" + i,
              "Query count occupation " + i,
              "IT",
              groups.get(i % FIXTURE_GROUPS));
      entityManager.persist(occupation);
      fixtureIds.add(occupation.getId());
      entityManager.persist(new OccupationSkill(occupation, skill, BigDecimal.ONE, true));
      // Two dates exercise the existing all-history LMI query, not just a single snapshot.
      entityManager.persist(
          new MarketDemandIndicator(
              occupation, "NATIONAL", new BigDecimal("90"), LocalDate.of(2026, 10, 1)));
      entityManager.persist(
          new MarketDemandIndicator(
              occupation, "NATIONAL", new BigDecimal("100"), LocalDate.of(2026, 11, 1)));
    }
    entityManager.flush();
    Long userId = candidate.getId();
    long totalOccupations = count("occupations");
    long totalGroups = count("occupation_groups");
    long totalMappings = count("occupation_skills");
    long totalIndicators = count("market_demand_indicators");
    System.out.printf(
        "W5-T1 dataset: fixtureOccupations=%d, fixtureGroups=%d, fixtureSkills=1, fixtureUserSkills=1, fixtureMappings=%d, fixtureIndicators=%d; totalOccupations=%d, totalGroups=%d, totalMappings=%d, totalIndicators=%d%n",
        FIXTURE_OCCUPATIONS,
        FIXTURE_GROUPS,
        FIXTURE_OCCUPATIONS,
        FIXTURE_OCCUPATIONS * 2,
        totalOccupations,
        totalGroups,
        totalMappings,
        totalIndicators);

    Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
    assertThat(statistics.isStatisticsEnabled()).isTrue();
    // Repeat with a cold persistence context; fixture setup, counts, and previous runs are excluded.
    for (int sample = 1; sample <= 2; sample++) {
      entityManager.clear();
      entityManagerFactory.getCache().evictAll();
      statistics.clear();
      List<RecommendationResponse> result = service.getRecommendations(userId, 10);
      entityManager.flush(); // Include the audit INSERT even if persistence timing changes.
      long statements = statistics.getPrepareStatementCount();
      long queries = statistics.getQueryExecutionCount();
      long inserts = statistics.getEntityInsertCount();
      long groupFetches =
          statistics.getEntityStatistics(OccupationGroup.class.getName()).getFetchCount();
      System.out.printf(
          "W5-T1 CURRENT SQL sample=%d: prepareStatementCount=%d, queryExecutionCount=%d, entityInsertCount=%d, groupEntityFetchCount=%d%n",
          sample, statements, queries, inserts, groupFetches);

      assertThat(result).hasSize(10);
      assertThat(result)
          .extracting(RecommendationResponse::occupationId)
          .allMatch(fixtureIds::contains);
      assertThat(result)
          .extracting(RecommendationResponse::groupName)
          .doesNotContainNull()
          .hasSize(10);
      assertThat(result.stream().map(RecommendationResponse::groupName).distinct().count())
          .isEqualTo(FIXTURE_GROUPS);
      // Characterization baseline, deliberately retained until the Phase 2 optimization.
      assertThat(statements)
          .as("current unoptimized SQL statements, including one audit INSERT")
          .isEqualTo(CURRENT_STATEMENT_COUNT);
      assertThat(queries).isEqualTo(5);
      assertThat(inserts).isEqualTo(1);
      assertThat(groupFetches).isEqualTo(5);
    }
  }

  private long count(String table) {
    // Only hard-coded fixture inventory table names are passed by this test.
    return jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Long.class);
  }
}
