package com.cnpm.careerrecommendation.module.recommendation.dto;

import com.cnpm.careerrecommendation.module.lmi.dto.MarketEvidence;

public record RecommendationResponse(
    int rank,
    Long occupationId,
    String occupationCode,
    String occupationTitle,
    String groupName,
    double finalScore,
    ScoreBreakdownResponse scoreBreakdown,
    String marketGrowth,
    int matchedSkillsCount,
    int totalRequiredSkillsCount,
    String explanation,
    MarketEvidence marketEvidence) {
  public RecommendationResponse(int rank, Long occupationId, String occupationCode, String occupationTitle,
      String groupName, double finalScore, ScoreBreakdownResponse scoreBreakdown, String marketGrowth,
      int matchedSkillsCount, int totalRequiredSkillsCount, String explanation) {
    this(rank, occupationId, occupationCode, occupationTitle, groupName, finalScore, scoreBreakdown, marketGrowth,
        matchedSkillsCount, totalRequiredSkillsCount, explanation, null);
  }
}
