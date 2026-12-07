package com.cnpm.careerrecommendation.module.recommendation.service;

import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.entity.OccupationSkill;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.recommendation.dto.MatchedSkillResponse;
import com.cnpm.careerrecommendation.module.recommendation.dto.MissingSkillResponse;
import com.cnpm.careerrecommendation.module.recommendation.dto.SkillGapResponse;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Pure mapping shared by single-occupation diagnostics and comparison; never accesses repositories. */
final class RecommendationSkillGapMapper {
  private RecommendationSkillGapMapper() {}

  static SkillGapResponse toResponse(
      RecommendationEngine engine, Occupation occupation,
      List<UserSkill> mine, List<OccupationSkill> requirements) {
    Map<Long, UserSkill> mineById = mine.stream()
        .collect(Collectors.toMap(s -> s.getSkill().getId(), s -> s, (a, b) -> a));
    List<MatchedSkillResponse> matched = new ArrayList<>();
    List<MissingSkillResponse> essential = new ArrayList<>();
    List<MissingSkillResponse> optional = new ArrayList<>();
    for (OccupationSkill requirement : requirements) {
      var skill = requirement.getSkill();
      var weight = requirement.getImportanceWeight();
      String importance = RecommendationEngine.importance(weight);
      UserSkill user = mineById.get(skill.getId());
      if (user != null) {
        matched.add(new MatchedSkillResponse(
            skill.getId(), skill.getName(), user.getProficiencyLevel(), importance, weight));
      } else {
        boolean required = Boolean.TRUE.equals(requirement.getIsRequired());
        var missing = new MissingSkillResponse(
            skill.getId(), skill.getName(), importance, weight,
            RecommendationEngine.priority(required, weight),
            RecommendationEngine.recommendationNote(required, weight));
        (required ? essential : optional).add(missing);
      }
    }
    Comparator<BigDecimal> weights = Comparator.nullsFirst(Comparator.reverseOrder());
    matched.sort(Comparator.comparing(MatchedSkillResponse::importanceWeight, weights)
        .thenComparing(MatchedSkillResponse::skillId));
    Comparator<MissingSkillResponse> missingOrder =
        Comparator.comparing(MissingSkillResponse::importanceWeight, weights)
            .thenComparing(MissingSkillResponse::skillId);
    essential.sort(missingOrder);
    optional.sort(missingOrder);
    return new SkillGapResponse(occupation.getId(), occupation.getTitle(),
        RecommendationEngine.round1(engine.skillMatch(mine, requirements)), matched, essential, optional);
  }
}
