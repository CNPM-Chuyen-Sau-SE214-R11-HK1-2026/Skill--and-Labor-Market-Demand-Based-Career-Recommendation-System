package com.cnpm.careerrecommendation.module.recommendation;

import static org.assertj.core.api.Assertions.assertThat;

import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.common.entity.SkillCategory;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.entity.OccupationGroup;
import com.cnpm.careerrecommendation.entity.OccupationSkill;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.recommendation.dto.RecommendationResponse;
import com.cnpm.careerrecommendation.module.recommendation.service.RecommendationService;
import com.cnpm.careerrecommendation.module.recommendation.service.CareerComparisonService;
import com.cnpm.careerrecommendation.repository.MarketDemandIndicatorRepository;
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
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Transactional;

/** Measures cold-context service SQL; fixture writes and audit logs roll back after the test. */
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
      "spring.jpa.properties.hibernate.generate_statistics=true",
      "spring.jpa.properties.hibernate.cache.use_second_level_cache=false",
      "spring.jpa.properties.hibernate.cache.use_query_cache=false",
      "logging.level.org.hibernate.stat=OFF",
      "logging.level.org.hibernate.engine.internal.StatisticalLoggingSessionEventListener=OFF"
    })
@TestPropertySource(properties = "careerrec.activity.cleanup.enabled=false")
@Transactional
class RecommendationQueryCountPostgresIT {

  private static final int FIXTURE_GROUPS = 5;
  // Deduplication checks the latest recommendation log under a PESSIMISTIC_WRITE lock on users(id):
  // - 5 recommendation SELECT queries + 1 latest-log SELECT query = 6 JPQL queries per call
  // - + 1 entityManager.find(User.class, userId, PESSIMISTIC_WRITE) SELECT ... FOR UPDATE statement
  //   (entity lock load increments prepareStatementCount by +1 without incrementing queryExecutionCount)
  // - sample 1 inserts 1 audit log (8 statements), sample 2 skips INSERT on matching fingerprint (7 statements).
  private static final long OPTIMIZED_QUERY_COUNT = 6;
  private static final long FIRST_RUN_STATEMENT_COUNT = 8;
  private static final long DEDUPED_RUN_STATEMENT_COUNT = 7;

  @Autowired private EntityManager entityManager;
  @Autowired private EntityManagerFactory entityManagerFactory;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private RecommendationService service;
  @Autowired private CareerComparisonService comparisons;
  @Autowired private MarketDemandIndicatorRepository indicators;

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

  @ParameterizedTest
  @ValueSource(ints = {20, 40})
  void topTenHasConstantStatementCountAndNoGroupFetchesIncludingUngroupedOccupation(
      int fixtureOccupations) {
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
    for (int i = 0; i < fixtureOccupations; i++) {
      Occupation occupation =
          new Occupation(
              "REC-CO-" + suffix + "-" + i,
              "Query count occupation " + i,
              "IT",
              i == 0 ? null : groups.get(i % FIXTURE_GROUPS));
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
        fixtureOccupations,
        FIXTURE_GROUPS,
        fixtureOccupations,
        fixtureOccupations * 2,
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
          "W5-T1 OPTIMIZED SQL sample=%d: prepareStatementCount=%d, queryExecutionCount=%d, entityInsertCount=%d, groupEntityFetchCount=%d%n",
          sample, statements, queries, inserts, groupFetches);

      assertThat(result).hasSize(10);
      assertThat(result)
          .extracting(RecommendationResponse::occupationId)
          .allMatch(fixtureIds::contains);
      assertThat(result.get(0).occupationId()).isEqualTo(fixtureIds.get(0));
      assertThat(result.get(0).groupName()).isNull();
      assertThat(result.stream().map(RecommendationResponse::groupName)
          .filter(java.util.Objects::nonNull).distinct().count())
          .isEqualTo(FIXTURE_GROUPS);
      long expectedStatements =
          sample == 1 ? FIRST_RUN_STATEMENT_COUNT : DEDUPED_RUN_STATEMENT_COUNT;
      long expectedInserts = sample == 1 ? 1L : 0L;
      assertThat(statements)
          .as(
              "sample %d SQL statements (5 recommendation SELECTs + 1 user FOR UPDATE lock + 1 latest-log SELECT + %d audit INSERT)",
              sample, expectedInserts)
          .isEqualTo(expectedStatements);
      assertThat(queries)
          .as("5 recommendation SELECTs + 1 latest-log SELECT for F5 deduplication")
          .isEqualTo(OPTIMIZED_QUERY_COUNT);
      assertThat(inserts)
          .as("sample 1 inserts audit log; sample 2 skips INSERT because snapshot matches")
          .isEqualTo(expectedInserts);
      assertThat(groupFetches).isZero();
    }
  }

  @Test
  void latestLmiQueryReturnsOneLatestRowPerOccupationAndRegionInDeterministicOrder() {
    String suffix = UUID.randomUUID().toString().substring(0, 8);
    Occupation first = new Occupation("LMI-A-" + suffix, "LMI A", "IT", null);
    Occupation second = new Occupation("LMI-B-" + suffix, "LMI B", "IT", null);
    entityManager.persist(first);
    entityManager.persist(second);
    LocalDate oldDate = LocalDate.of(2026, 10, 1);
    LocalDate latestDate = LocalDate.of(2026, 11, 1);
    entityManager.persist(new MarketDemandIndicator(first, "NATIONAL", BigDecimal.ONE, oldDate));
    entityManager.persist(new MarketDemandIndicator(first, "HCMC", BigDecimal.ONE, oldDate));
    MarketDemandIndicator national =
        new MarketDemandIndicator(first, "NATIONAL", new BigDecimal("80"), latestDate);
    MarketDemandIndicator hcmc =
        new MarketDemandIndicator(first, "HCMC", new BigDecimal("90"), latestDate);
    MarketDemandIndicator otherOccupation =
        new MarketDemandIndicator(second, "NATIONAL", new BigDecimal("70"), oldDate.plusDays(1));
    entityManager.persist(national);
    entityManager.persist(hcmc);
    entityManager.persist(new MarketDemandIndicator(second, "NATIONAL", BigDecimal.ONE, oldDate));
    entityManager.persist(otherOccupation);
    entityManager.flush();
    entityManager.clear();

    var latest = indicators.findLatestSnapshotsByOccupationIds(List.of(first.getId(), second.getId()));
    assertThat(latest).extracting(MarketDemandIndicator::getId)
        .containsExactly(hcmc.getId(), national.getId(), otherOccupation.getId());
    assertThat(latest).extracting(MarketDemandIndicator::getDemandScore)
        .containsExactly(new BigDecimal("90.00"), new BigDecimal("80.00"), new BigDecimal("70.00"));
    System.out.println("W5-T1 latest LMI: historicalRows=6, latestRows=3, occupationRegionPairs=3, order=snapshotDate DESC,id DESC");
  }

  @Test
  void compareUsesFiveStatementsForTwoThreeAndFourIdsWithoutAuditWrites() {
    String suffix = UUID.randomUUID().toString().substring(0, 8);
    User candidate = new User("compare-" + suffix + "@test.invalid", "unused-test-hash",
        "Compare query count", Role.ROLE_CANDIDATE);
    entityManager.persist(candidate);
    SkillCategory category = new SkillCategory("CMP-CAT-" + suffix, "Compare category", "IT");
    entityManager.persist(category);
    Skill known = new Skill("CMP-K-" + suffix, "Known", Skill.TYPE_TECHNICAL, category);
    Skill missing = new Skill("CMP-M-" + suffix, "Missing", Skill.TYPE_TECHNICAL, category);
    entityManager.persist(known);
    entityManager.persist(missing);
    entityManager.persist(new UserSkill(candidate, known, "ADVANCED", BigDecimal.ONE));
    CandidateProfile profile = new CandidateProfile(candidate);
    profile.setPreferredLocation(" hcmc ");
    entityManager.persist(profile);
    List<Long> ids = new ArrayList<>();
    java.util.Map<Long, String> expectedRegions = new java.util.HashMap<>();
    java.util.Map<Long, String> expectedDemand = new java.util.HashMap<>();
    for (int i = 0; i < 4; i++) {
      OccupationGroup group = new OccupationGroup("CMP-G-" + suffix + "-" + i, "Compare " + i, "IT");
      entityManager.persist(group);
      Occupation occupation = new Occupation("CMP-O-" + suffix + "-" + i, "Compare " + i, "IT",
          i == 0 ? null : group);
      entityManager.persist(occupation);
      ids.add(0, occupation.getId()); // Non-ascending input proves response order is not database order.
      entityManager.persist(new OccupationSkill(occupation, known, BigDecimal.ONE, true));
      entityManager.persist(new OccupationSkill(occupation, missing, new BigDecimal("0.80"), true));
      if (i == 0) {
        // Only an unrelated region exists (candidate prefers HCMC) and no NATIONAL snapshot:
        // selector must not fall back to another region, so lmi is null and demandScore is neutral (50).
        entityManager.persist(new MarketDemandIndicator(occupation, "HANOI",
            new BigDecimal("60"), LocalDate.of(2026, 11, 1)));
      } else if (i < 3) {
        entityManager.persist(new MarketDemandIndicator(occupation, "NATIONAL",
            new BigDecimal("90"), LocalDate.of(2026, 11, 1)));
        entityManager.persist(new MarketDemandIndicator(occupation, i == 1 ? "HCMC" : "HANOI",
            new BigDecimal("80"), LocalDate.of(2026, 11, 1)));
        expectedRegions.put(occupation.getId(), i == 1 ? "HCMC" : "NATIONAL");
        expectedDemand.put(occupation.getId(), i == 1 ? "80" : "90");
      }
    }
    entityManager.flush();
    long logsBefore = count("recommendation_logs");
    Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
    for (int size = 2; size <= 4; size++) {
      var requested = ids.subList(0, size);
      entityManager.clear();
      entityManagerFactory.getCache().evictAll();
      statistics.clear();
      var result = comparisons.compare(candidate.getId(), requested.stream()
          .map(String::valueOf).collect(java.util.stream.Collectors.joining(",")));
      entityManager.flush();
      long statements = statistics.getPrepareStatementCount();
      long inserts = statistics.getEntityInsertCount();
      long groupFetches = statistics.getEntityStatistics(OccupationGroup.class.getName()).getFetchCount();
      System.out.printf("W5-T1 COMPARE SQL ids=%d: prepareStatementCount=%d, entityInsertCount=%d, groupEntityFetchCount=%d%n",
          size, statements, inserts, groupFetches);
      assertThat(statements).isEqualTo(5);
      assertThat(groupFetches).isZero();
      assertThat(statistics.getEntityFetchCount()).isZero();
      assertThat(inserts).isZero();
      assertThat(count("recommendation_logs")).isEqualTo(logsBefore);
      assertThat(result).extracting(r -> r.occupationId()).containsExactlyElementsOf(requested);
      assertThat(result).allSatisfy(item -> {
        assertThat(item.matchedSkills()).hasSize(1);
        assertThat(item.missingEssentialSkills()).hasSize(1);
        String region = expectedRegions.get(item.occupationId());
        if (region == null) {
          assertThat(item.lmi()).isNull();
          assertThat(item.scoreBreakdown().demandScore()).isEqualTo(50);
        } else {
          assertThat(item.lmi().region()).isEqualTo(region);
          assertThat(item.lmi().demandScore())
              .isEqualByComparingTo(expectedDemand.get(item.occupationId()));
        }
      });
      if (size == 4) assertThat(result.get(3).groupName()).isNull();
    }
  }

  private long count(String table) {
    // Only hard-coded fixture inventory table names are passed by this test.
    return jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Long.class);
  }
}
