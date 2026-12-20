package com.cnpm.careerrecommendation.module.recommendation.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record CareerComparisonResponse(
    Long occupationId,
    String occupationCode,
    String occupationTitle,
    String groupName,
    double finalScore,
    ScoreBreakdownResponse scoreBreakdown,
    double matchPercentage,
    List<MatchedSkillResponse> matchedSkills,
    List<MissingSkillResponse> missingEssentialSkills,
    List<MissingSkillResponse> missingOptionalSkills,
    LmiResponse lmi,
    SalaryResponse salary) {

  public record LmiResponse(
      String region,
      BigDecimal demandScore,
      BigDecimal growthRatePct,
      Integer openJobPostingsCount,
      LocalDate snapshotDate,
      com.cnpm.careerrecommendation.module.lmi.dto.MarketEvidence marketEvidence) {}

  public record SalaryResponse(BigDecimal entry, BigDecimal mid, String currency) {}
}
