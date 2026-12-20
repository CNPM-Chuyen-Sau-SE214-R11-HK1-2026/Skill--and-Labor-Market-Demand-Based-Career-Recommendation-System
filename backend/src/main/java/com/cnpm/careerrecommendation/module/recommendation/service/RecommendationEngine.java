package com.cnpm.careerrecommendation.module.recommendation.service;

import com.cnpm.careerrecommendation.config.CurrencyProperties;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.entity.OccupationSkill;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.lmi.service.MarketDemandSelectionPolicy;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

@Component
public class RecommendationEngine {
  private static final double SKILL_WEIGHT = 0.6;
  private static final double DEMAND_WEIGHT = 0.3;
  private static final double PREFERENCE_WEIGHT = 0.1;
  private static final double NEUTRAL_SCORE = 50.0;
  private static final double FULL_SCORE = 100.0;
  private static final double ZERO_SCORE = 0.0;
  private static final BigDecimal SALARY_TOLERANCE_LOWER = new BigDecimal("0.8");
  private static final BigDecimal SALARY_TOLERANCE_UPPER = new BigDecimal("1.2");

  private final SalaryNormalizer salaryNormalizer;
  private final MarketDemandSelectionPolicy marketDemandSelectionPolicy;

  @Autowired
  public RecommendationEngine(
      SalaryNormalizer salaryNormalizer, MarketDemandSelectionPolicy marketDemandSelectionPolicy) {
    this.salaryNormalizer = salaryNormalizer;
    this.marketDemandSelectionPolicy = marketDemandSelectionPolicy;
  }

  public RecommendationEngine(SalaryNormalizer salaryNormalizer) {
    this(salaryNormalizer, new MarketDemandSelectionPolicy(false));
  }

  public RecommendationEngine(MarketDemandSelectionPolicy marketDemandSelectionPolicy) {
    this(new SalaryNormalizer(new CurrencyProperties()), marketDemandSelectionPolicy);
  }

  public RecommendationEngine() {
    this(new SalaryNormalizer(new CurrencyProperties()), new MarketDemandSelectionPolicy(false));
  }

  public record Score(
      double skillMatchPct,
      double demandScore,
      double preferenceMatchPct,
      double finalScore,
      MarketDemandIndicator indicator) {}

  public Score score(
      Occupation occupation,
      List<UserSkill> userSkills,
      List<OccupationSkill> occupationSkills,
      CandidateProfile profile,
      List<MarketDemandIndicator> indicators) {
    double skill = skillMatch(userSkills, occupationSkills);
    MarketDemandIndicator indicator = selectIndicator(profile, indicators);
    double demand =
        clamp(
            indicator == null || indicator.getDemandScore() == null
                ? NEUTRAL_SCORE
                : indicator.getDemandScore().doubleValue());
    double preference = preferenceMatch(occupation, profile);
    // Preserve baseline scoring formula (0.60 skill + 0.30 demand + 0.10 preference) until UC-15/16/29 align.
    return new Score(
        skill,
        demand,
        preference,
        clamp(SKILL_WEIGHT * skill + DEMAND_WEIGHT * demand + PREFERENCE_WEIGHT * preference),
        indicator);
  }

  public static double[] weightsForPriority(String priority) {
    if (priority == null || priority.isBlank()) return new double[] {0.60, 0.30, 0.10};
    return switch (priority.trim().toUpperCase()) {
      case "SKILL_MATCH" -> new double[] {0.75, 0.15, 0.10};
      case "MARKET_DEMAND" -> new double[] {0.40, 0.50, 0.10};
      case "SALARY" -> new double[] {0.45, 0.20, 0.35};
      default -> new double[] {0.60, 0.30, 0.10};
    };
  }

  public double skillMatch(List<UserSkill> userSkills, List<OccupationSkill> occupationSkills) {
    if (userSkills == null
        || userSkills.isEmpty()
        || occupationSkills == null
        || occupationSkills.isEmpty()) return ZERO_SCORE;
    Map<Long, UserSkill> skills =
        userSkills.stream()
            .collect(Collectors.toMap(s -> s.getSkill().getId(), Function.identity(), (a, b) -> a));
    double total = 0, matched = 0;
    for (OccupationSkill os : occupationSkills) {
      double weight = os.getImportanceWeight() == null ? 0 : os.getImportanceWeight().doubleValue();
      total += weight;
      UserSkill user = skills.get(os.getSkill().getId());
      if (user != null) matched += weight * proficiency(user.getProficiencyLevel());
    }
    return total <= 0 ? ZERO_SCORE : clamp(matched / total * FULL_SCORE);
  }

  public double preferenceMatch(Occupation occupation, CandidateProfile profile) {
    if (profile == null) return NEUTRAL_SCORE;
    double total = 0;
    int criteria = 0;
    if (profile.getTargetIndustry() != null && !profile.getTargetIndustry().isBlank()) {
      total +=
          profile
                  .getTargetIndustry()
                  .trim()
                  .equalsIgnoreCase(
                      occupation.getIndustry() == null ? "" : occupation.getIndustry().trim())
              ? FULL_SCORE
              : ZERO_SCORE;
      criteria++;
    }
    Set<Long> targetOccupationIds = profile.getTargetOccupationIds();
    if (targetOccupationIds != null && !targetOccupationIds.isEmpty()) {
      total +=
          occupation.getId() != null && targetOccupationIds.contains(occupation.getId())
              ? FULL_SCORE
              : ZERO_SCORE;
      criteria++;
    }
    BigDecimal rawMin = profile.getExpectedSalaryMin();
    BigDecimal rawMax = profile.getExpectedSalaryMax();
    if (rawMin != null || rawMax != null) {
      BigDecimal min =
          salaryNormalizer.toMonthlyVnd(
              rawMin, profile.getSalaryCurrency(), profile.getSalaryPeriod());
      BigDecimal max =
          salaryNormalizer.toMonthlyVnd(
              rawMax, profile.getSalaryCurrency(), profile.getSalaryPeriod());
      BigDecimal a = occupation.getEntrySalaryAvg(), b = occupation.getMidSalaryAvg();
      double salary = NEUTRAL_SCORE;
      if (a != null || b != null) {
        BigDecimal lo = a == null ? b : b == null ? a : a.min(b),
            hi = a == null ? b : b == null ? a : a.max(b);
        boolean overlaps =
            (max == null || lo.compareTo(max) <= 0) && (min == null || hi.compareTo(min) >= 0);
        if (overlaps) salary = FULL_SCORE;
        else if (min != null && hi.compareTo(min.multiply(SALARY_TOLERANCE_LOWER)) >= 0
            || max != null && lo.compareTo(max.multiply(SALARY_TOLERANCE_UPPER)) <= 0)
          salary = NEUTRAL_SCORE;
        else salary = ZERO_SCORE;
      }
      total += salary;
      criteria++;
    }
    return criteria == 0 ? NEUTRAL_SCORE : total / criteria;
  }

  public MarketDemandIndicator selectIndicator(
      CandidateProfile profile, List<MarketDemandIndicator> indicators) {
    return marketDemandSelectionPolicy.select(profile, indicators);
  }

  public static double round1(double value) {
    return BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP).doubleValue();
  }

  public static double clamp(double value) {
    return Math.max(ZERO_SCORE, Math.min(FULL_SCORE, value));
  }

  public static double proficiency(String level) {
    if (level == null) return .5;
    return switch (level.trim().toUpperCase()) {
      case "INTERMEDIATE" -> .8;
      case "ADVANCED", "EXPERT" -> 1;
      default -> .5;
    };
  }

  public static String importance(BigDecimal weight) {
    double w = weight == null ? 0 : weight.doubleValue();
    return w >= .70 ? "HIGH" : w >= .40 ? "MEDIUM" : "LOW";
  }

  public static String priority(boolean required, BigDecimal weight) {
    double w = weight == null ? 0 : weight.doubleValue();
    return required && w >= .70 ? "CRITICAL" : required ? "HIGH" : w >= .40 ? "MEDIUM" : "LOW";
  }

  public static String recommendationNote(boolean required, BigDecimal weight) {
    String requirement = required ? "required" : "optional";
    String importanceWeight =
        (weight == null ? BigDecimal.ZERO : weight)
            .setScale(2, RoundingMode.HALF_UP)
            .toPlainString();
    return "Develop this "
        + requirement
        + " skill ("
        + priority(required, weight)
        + " priority; importance weight "
        + importanceWeight
        + ") to improve your match for this occupation.";
  }

  public static Comparator<Ranked> rankingOrder() {
    return Comparator.comparingDouble((Ranked r) -> r.score.finalScore())
        .reversed()
        .thenComparing(Comparator.comparingDouble((Ranked r) -> r.score.skillMatchPct()).reversed())
        .thenComparing(Comparator.comparingDouble((Ranked r) -> r.score.demandScore()).reversed())
        .thenComparing(r -> r.occupation.getId());
  }

  public record Ranked(Occupation occupation, Score score, List<OccupationSkill> skills) {}
}
