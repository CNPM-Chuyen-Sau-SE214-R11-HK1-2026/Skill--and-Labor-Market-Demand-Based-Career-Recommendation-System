package com.cnpm.careerrecommendation.module.recommendation;

import static org.junit.jupiter.api.Assertions.*;

import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.config.CurrencyProperties;
import com.cnpm.careerrecommendation.entity.*;
import com.cnpm.careerrecommendation.module.lmi.service.MarketDemandSelectionPolicy;
import com.cnpm.careerrecommendation.module.recommendation.service.RecommendationEngine;
import com.cnpm.careerrecommendation.module.recommendation.service.SalaryNormalizer;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class RecommendationEngineTest {
  private final RecommendationEngine engine = new RecommendationEngine();

  @Test
  @DisplayName("SkillMatch applies proficiency multipliers and weighted average")
  void weightedSkillMatch() {
    Occupation o = new Occupation("X", "X", null, null);
    Skill a = skill(1L, "A"), b = skill(2L, "B"), c = skill(3L, "C"), d = skill(4L, "D");
    var req =
        List.of(
            new OccupationSkill(o, a, BigDecimal.ONE, true),
            new OccupationSkill(o, b, BigDecimal.ONE, true),
            new OccupationSkill(o, c, BigDecimal.ONE, true),
            new OccupationSkill(o, d, BigDecimal.ONE, true));
    var users =
        List.of(
            user(a, "BEGINNER"), user(b, "INTERMEDIATE"), user(c, "ADVANCED"), user(d, "EXPERT"));
    assertEquals(82.5, engine.skillMatch(users, req), 0.001);
  }

  @Test
  @DisplayName("Optional occupation skills retain their contribution to weighted skill match")
  void optionalSkillsRetainWeightedSkillMatch() {
    Skill required = skill(1L, "Required"), optional = skill(2L, "Optional");
    Occupation occupation = new Occupation("X", "X", null, null);
    var mappings =
        List.of(
            new OccupationSkill(occupation, required, BigDecimal.ONE, true),
            new OccupationSkill(occupation, optional, BigDecimal.ONE, false));

    assertEquals(50, engine.skillMatch(List.of(user(required, "EXPERT")), mappings));
  }

  @Test
  @DisplayName("Recommendation notes state required status, weight, and priority")
  void recommendationNoteIncludesRequiredStatusWeightAndPriority() {
    assertEquals(
        "Develop this required skill (CRITICAL priority; importance weight 0.80) to improve your match for this occupation.",
        RecommendationEngine.recommendationNote(true, new BigDecimal("0.80")));
    assertEquals(
        "Develop this optional skill (MEDIUM priority; importance weight 0.40) to improve your match for this occupation.",
        RecommendationEngine.recommendationNote(false, new BigDecimal("0.40")));
  }

  @Test
  @DisplayName("Empty user, occupation skills, and zero weights produce zero skill match")
  void emptyAndZeroWeights() {
    Skill s = skill(1L, "A");
    Occupation o = new Occupation("X", "X", null, null);
    assertEquals(0, engine.skillMatch(List.of(user(s, "EXPERT")), List.of()));
    assertEquals(
        0, engine.skillMatch(List.of(), List.of(new OccupationSkill(o, s, BigDecimal.ONE, true))));
    assertEquals(
        0,
        engine.skillMatch(
            List.of(user(s, "EXPERT")), List.of(new OccupationSkill(o, s, BigDecimal.ZERO, true))));
  }

  @Test
  @DisplayName("SkillMatch is zero without overlap and one hundred for advanced full coverage")
  void bounds() {
    Skill a = skill(1L, "A"), b = skill(2L, "B");
    Occupation o = new Occupation("X", "X", null, null);
    var req = List.of(new OccupationSkill(o, a, BigDecimal.ONE, true));
    assertEquals(0, engine.skillMatch(List.of(user(b, "EXPERT")), req));
    assertEquals(100, engine.skillMatch(List.of(user(a, "ADVANCED")), req));
  }

  @Test
  @DisplayName("Preferences are neutral when absent and compare active industry criterion")
  void preference() {
    Occupation o = new Occupation("X", "X", "Technology", null);
    CandidateProfile p = new CandidateProfile();
    assertEquals(50, engine.preferenceMatch(o, p));
    p.setTargetIndustry("Technology");
    assertEquals(100, engine.preferenceMatch(o, p));
    p.setTargetIndustry("Healthcare");
    assertEquals(0, engine.preferenceMatch(o, p));
  }

  @Test
  @DisplayName("Missing demand indicators use neutral demand")
  void missingDemand() {
    var score =
        engine.score(new Occupation("X", "X", null, null), List.of(), List.of(), null, List.of());
    assertEquals(50, score.demandScore());
    assertNull(score.indicator());
  }

  @Test
  @DisplayName("Salary boundary within twenty percent is partial fit")
  void salaryTolerance() {
    Occupation o = new Occupation("X", "X", null, null);
    o.setEntrySalaryAvg(new BigDecimal("100"));
    o.setMidSalaryAvg(new BigDecimal("100"));
    CandidateProfile p = new CandidateProfile();
    p.setExpectedSalaryMin(new BigDecimal("120"));
    assertEquals(50, engine.preferenceMatch(o, p));
  }

  @Test
  @DisplayName("Salary normalization converts USD and YEAR expectations into monthly VND using configured rate")
  void salaryCurrencyAndPeriodNormalization() {
    CurrencyProperties props = new CurrencyProperties();
    props.setUsdToVnd(new BigDecimal("25000"));
    RecommendationEngine customEngine = new RecommendationEngine(new SalaryNormalizer(props));

    Occupation o = new Occupation("SOC-1", "Backend", "Công nghệ Thông tin", null);
    o.setId(10L);
    o.setEntrySalaryAvg(new BigDecimal("15000000"));
    o.setMidSalaryAvg(new BigDecimal("35000000"));

    // $1,000/month * 25,000 = 25,000,000 VND/month -> overlaps [15M, 35M] -> 100
    CandidateProfile usdMonth = new CandidateProfile();
    usdMonth.setExpectedSalaryMin(new BigDecimal("1000"));
    usdMonth.setExpectedSalaryMax(new BigDecimal("1200"));
    usdMonth.setSalaryCurrency(CandidateProfile.SALARY_CURRENCY_USD);
    usdMonth.setSalaryPeriod(CandidateProfile.SALARY_PERIOD_MONTH);
    assertEquals(100, customEngine.preferenceMatch(o, usdMonth));

    // 240M-360M VND/year / 12 = 20M-30M VND/month -> overlaps [15M, 35M] -> 100
    CandidateProfile vndYear = new CandidateProfile();
    vndYear.setExpectedSalaryMin(new BigDecimal("240000000"));
    vndYear.setExpectedSalaryMax(new BigDecimal("360000000"));
    vndYear.setSalaryCurrency(CandidateProfile.SALARY_CURRENCY_VND);
    vndYear.setSalaryPeriod(CandidateProfile.SALARY_PERIOD_YEAR);
    assertEquals(100, customEngine.preferenceMatch(o, vndYear));

    // $12,000/year * 25,000 / 12 = 25M VND/month -> overlaps [15M, 35M] -> 100
    CandidateProfile usdYear = new CandidateProfile();
    usdYear.setExpectedSalaryMin(new BigDecimal("12000"));
    usdYear.setSalaryCurrency(CandidateProfile.SALARY_CURRENCY_USD);
    usdYear.setSalaryPeriod(CandidateProfile.SALARY_PERIOD_YEAR);
    assertEquals(100, customEngine.preferenceMatch(o, usdYear));

    // $5,000/month * 25,000 = 125M VND/month -> far above 35M -> 0
    CandidateProfile tooHigh = new CandidateProfile();
    tooHigh.setExpectedSalaryMin(new BigDecimal("5000"));
    tooHigh.setSalaryCurrency(CandidateProfile.SALARY_CURRENCY_USD);
    tooHigh.setSalaryPeriod(CandidateProfile.SALARY_PERIOD_MONTH);
    assertEquals(0, customEngine.preferenceMatch(o, tooHigh));
  }

  @Test
  @DisplayName("Target occupation preference scores 100 for selected occupations, 0 otherwise, and averages with active criteria")
  void targetOccupationPreferenceCriterion() {
    Occupation matched = new Occupation("SOC-1", "Backend", "Công nghệ Thông tin", null);
    matched.setId(1L);
    matched.setEntrySalaryAvg(new BigDecimal("15000000"));
    matched.setMidSalaryAvg(new BigDecimal("35000000"));

    Occupation unmatched = new Occupation("SOC-2", "Frontend", "Công nghệ Thông tin", null);
    unmatched.setId(2L);
    unmatched.setEntrySalaryAvg(new BigDecimal("15000000"));
    unmatched.setMidSalaryAvg(new BigDecimal("35000000"));

    CandidateProfile onlyTargets = new CandidateProfile();
    onlyTargets.setTargetOccupationIds(Set.of(1L, 3L));
    assertEquals(100, engine.preferenceMatch(matched, onlyTargets));
    assertEquals(0, engine.preferenceMatch(unmatched, onlyTargets));

    // Industry (100) + TargetOccupation (0 for unmatched) + Salary (100) -> 200 / 3 = 66.666...
    CandidateProfile combined = new CandidateProfile();
    combined.setTargetIndustry("Công nghệ Thông tin");
    combined.setTargetOccupationIds(Set.of(1L));
    combined.setExpectedSalaryMin(new BigDecimal("20000000"));
    combined.setExpectedSalaryMax(new BigDecimal("30000000"));
    assertEquals(100, engine.preferenceMatch(matched, combined), 0.001);
    assertEquals(200.0 / 3.0, engine.preferenceMatch(unmatched, combined), 0.001);
  }

  @Test
  @DisplayName("Demand selection falls back from preferred region to NATIONAL and never to an unrelated region")
  void demandFallback() {
    Occupation o = new Occupation("X", "X", null, null);
    var local = mdi(o, "HANOI", 80);
    var national = mdi(o, "NATIONAL", 60);
    var other = mdi(o, "OTHER", 30);
    CandidateProfile p = new CandidateProfile();
    p.setPreferredLocation("hanoi");
    assertEquals("HANOI", engine.selectIndicator(p, List.of(other, national, local)).getRegion());
    p.setPreferredLocation("missing");
    assertEquals("NATIONAL", engine.selectIndicator(p, List.of(other, national)).getRegion());
    assertEquals("NATIONAL", engine.selectIndicator(null, List.of(other, national)).getRegion());
    p.setPreferredLocation("DANANG");
    assertNull(engine.selectIndicator(p, List.of(local)));
    assertNull(engine.selectIndicator(null, List.of(other)));
  }

  @Test
  @DisplayName("Missing preferred region and NATIONAL demand uses NEUTRAL_SCORE and null indicator")
  void missingRegionalAndNationalDemandUsesNeutralScoreAndNullIndicator() {
    Occupation o = new Occupation("X", "X", null, null);
    var hanoiOnly = mdi(o, "HANOI", 85);

    CandidateProfile danangProfile = new CandidateProfile();
    danangProfile.setPreferredLocation("DANANG");
    var danangScore = engine.score(o, List.of(), List.of(), danangProfile, List.of(hanoiOnly));
    assertEquals(50.0, danangScore.demandScore());
    assertNull(danangScore.indicator());

    var noLocationScore = engine.score(o, List.of(), List.of(), null, List.of(hanoiOnly));
    assertEquals(50.0, noLocationScore.demandScore());
    assertNull(noLocationScore.indicator());
  }

  @Test
  @DisplayName("Shared selection policy toggles fresh sampled demand and always ignores stale samples")
  void sampledDemandRequiresFlagAndExactRegionAndYieldsToManualRegionalData() {
    var occupation = new Occupation("X", "X", null, null);
    var sampled = mdi(occupation, "TECHJOBS_HCMC", 80);
    var today = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
    sampled.setSnapshotDate(today);
    org.springframework.test.util.ReflectionTestUtils.setField(sampled, "sourceObservationId", 42L);
    var national = mdi(occupation, "NATIONAL", 60);
    var regional = mdi(occupation, "HCMC", 70);
    var profile = new CandidateProfile();
    profile.setPreferredLocation("HCMC");

    var disabledEngine = new RecommendationEngine(new MarketDemandSelectionPolicy(false));
    var enabledEngine = new RecommendationEngine(new MarketDemandSelectionPolicy(true));

    assertEquals(national, disabledEngine.selectIndicator(profile, List.of(sampled, national)));
    assertEquals(
        60.0,
        disabledEngine.score(occupation, List.of(), List.of(), profile, List.of(sampled, national))
            .demandScore());

    assertEquals(sampled, enabledEngine.selectIndicator(profile, List.of(sampled, national)));
    assertEquals(
        80.0,
        enabledEngine.score(occupation, List.of(), List.of(), profile, List.of(sampled, national))
            .demandScore());

    sampled.setSnapshotDate(today.minusDays(3));
    assertEquals(national, enabledEngine.selectIndicator(profile, List.of(sampled, national)));
    var staleOnlyScore =
        enabledEngine.score(occupation, List.of(), List.of(), profile, List.of(sampled));
    assertEquals(50.0, staleOnlyScore.demandScore());
    assertNull(staleOnlyScore.indicator());

    sampled.setSnapshotDate(today);
    assertEquals(
        regional, enabledEngine.selectIndicator(profile, List.of(sampled, national, regional)));
    profile.setPreferredLocation("HANOI");
    assertEquals(national, enabledEngine.selectIndicator(profile, List.of(sampled, national)));
    assertNull(enabledEngine.selectIndicator(null, List.of(sampled)));
  }

  @Test
  @DisplayName("Ranking applies final score, skill match, demand, then id")
  void rankingTies() {
    double[][] vals = {{80, 90, 50, 70}, {90, 70, 50, 70}, {90, 80, 60, 70}, {90, 80, 60, 70}};
    List<RecommendationEngine.Ranked> rows = new ArrayList<>();
    for (int i = 0; i < 4; i++) {
      Occupation o = new Occupation("O" + i, "O", null, null);
      o.setId(4L - i);
      rows.add(
          new RecommendationEngine.Ranked(
              o,
              new RecommendationEngine.Score(vals[i][0], vals[i][1], vals[i][2], vals[i][3], null),
              List.of()));
    }
    rows.sort(RecommendationEngine.rankingOrder());
    assertEquals(List.of(1L, 2L, 3L, 4L), rows.stream().map(r -> r.occupation().getId()).toList());
  }

  @Test
  @DisplayName("NFR-06 ranks one thousand occupations within 500ms")
  void benchmark() {
    List<Skill> skills = new ArrayList<>();
    for (long i = 1; i <= 10; i++) skills.add(skill(i, "S" + i));
    List<UserSkill> mine = skills.stream().map(s -> user(s, "ADVANCED")).toList();
    List<RecommendationEngine.Ranked> ranked = new ArrayList<>();
    long start = System.nanoTime();
    for (long i = 1; i <= 1000; i++) {
      Occupation o = new Occupation("O" + i, "Occupation" + i, null, null);
      o.setId(i);
      List<OccupationSkill> req =
          skills.stream().map(s -> new OccupationSkill(o, s, BigDecimal.ONE, true)).toList();
      var indicator = mdi(o, "NATIONAL", 75);
      ranked.add(
          new RecommendationEngine.Ranked(
              o, engine.score(o, mine, req, null, List.of(indicator)), req));
    }
    ranked.sort(RecommendationEngine.rankingOrder());
    List<?> top = ranked.stream().limit(10).toList();
    long elapsed = (System.nanoTime() - start) / 1_000_000;
    System.out.println(
        "NFR06 benchmark: 1000 occupations x 10 skills, 1000 indicators, Top-10: "
            + elapsed
            + " ms");
    assertEquals(10, top.size());
    assertTrue(elapsed < 500, "benchmark took " + elapsed + " ms");
  }

  private static MarketDemandIndicator mdi(Occupation o, String region, int demand) {
    return new MarketDemandIndicator(o, region, new BigDecimal(demand), java.time.LocalDate.now());
  }

  private static Skill skill(Long id, String name) {
    Skill s = new Skill(name, name, "TECHNICAL", null);
    s.setId(id);
    return s;
  }

  private static UserSkill user(Skill skill, String level) {
    UserSkill s = new UserSkill();
    s.setSkill(skill);
    s.setProficiencyLevel(level);
    return s;
  }
}
