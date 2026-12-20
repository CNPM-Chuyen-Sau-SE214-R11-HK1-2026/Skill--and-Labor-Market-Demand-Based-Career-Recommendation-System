package com.cnpm.careerrecommendation.module.recommendation.service;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.entity.OccupationSkill;
import com.cnpm.careerrecommendation.module.recommendation.dto.CareerComparisonResponse;
import com.cnpm.careerrecommendation.module.recommendation.dto.ScoreBreakdownResponse;
import com.cnpm.careerrecommendation.repository.CandidateProfileRepository;
import com.cnpm.careerrecommendation.repository.MarketDemandIndicatorRepository;
import com.cnpm.careerrecommendation.repository.OccupationRepository;
import com.cnpm.careerrecommendation.repository.OccupationSkillRepository;
import com.cnpm.careerrecommendation.repository.UserSkillRepository;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CareerComparisonService {
  private static final String FORMULA = "0.6 * SkillMatch + 0.3 * DemandScore + 0.1 * PrefMatch";
  private final RecommendationEngine engine;
  private final OccupationRepository occupations;
  private final OccupationSkillRepository mappings;
  private final MarketDemandIndicatorRepository indicators;
  private final UserSkillRepository userSkills;
  private final CandidateProfileRepository profiles;

  public CareerComparisonService(
      RecommendationEngine engine, OccupationRepository occupations,
      OccupationSkillRepository mappings, MarketDemandIndicatorRepository indicators,
      UserSkillRepository userSkills, CandidateProfileRepository profiles) {
    this.engine = engine;
    this.occupations = occupations;
    this.mappings = mappings;
    this.indicators = indicators;
    this.userSkills = userSkills;
    this.profiles = profiles;
  }

  @Transactional(readOnly = true)
  public List<CareerComparisonResponse> compare(Long userId, String occupationIds) {
    if (userId == null) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authenticated candidate is required.");
    }
    List<Long> ids = parseIds(occupationIds);
    Map<Long, Occupation> byId = occupations.findByIdInWithGroup(ids).stream()
        .collect(Collectors.toMap(Occupation::getId, Function.identity()));
    List<Long> missing = ids.stream().filter(id -> !byId.containsKey(id)).toList();
    if (!missing.isEmpty()) {
      throw new ApiException(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND", "Unknown occupation IDs: " + missing);
    }
    var mine = userSkills.findByUserId(userId);
    if (mine.isEmpty()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "NO_SKILLS_DECLARED",
          "Please add at least one skill to your profile before comparing occupations.");
    }
    var profile = profiles.findByUserId(userId).orElse(null);
    Map<Long, List<OccupationSkill>> byOccupation = mappings.findByOccupationIdInWithSkills(ids).stream()
        .collect(Collectors.groupingBy(mapping -> mapping.getOccupation().getId()));
    Map<Long, List<MarketDemandIndicator>> byIndicator =
        indicators.findLatestSnapshotsByOccupationIds(ids).stream()
            .collect(Collectors.groupingBy(indicator -> indicator.getOccupation().getId()));
    List<CareerComparisonResponse> result = new ArrayList<>();
    for (Long id : ids) {
      Occupation occupation = byId.get(id);
      var skills = byOccupation.getOrDefault(id, List.of());
      var score = engine.score(occupation, mine, skills, profile, byIndicator.getOrDefault(id, List.of()));
      var gap = RecommendationSkillGapMapper.toResponse(engine, occupation, mine, skills);
      MarketDemandIndicator indicator = score.indicator();
      var lmi = indicator == null ? null : new CareerComparisonResponse.LmiResponse(
          indicator.getRegion(), indicator.getDemandScore(), indicator.getGrowthRatePct(),
          indicator.getOpenJobPostingsCount(), indicator.getSnapshotDate(),
          com.cnpm.careerrecommendation.module.lmi.dto.MarketEvidence.describe(indicator,
              profile == null ? null : profile.getPreferredLocation()));
      result.add(new CareerComparisonResponse(
          occupation.getId(), occupation.getCode(), occupation.getTitle(),
          occupation.getGroup() == null ? null : occupation.getGroup().getName(),
          RecommendationEngine.round1(score.finalScore()),
          new ScoreBreakdownResponse(RecommendationEngine.round1(score.skillMatchPct()),
              RecommendationEngine.round1(score.demandScore()),
              RecommendationEngine.round1(score.preferenceMatchPct()), FORMULA),
          gap.matchPercentage(), gap.matchedSkills(), gap.missingEssentialSkills(), gap.missingOptionalSkills(),
          lmi, new CareerComparisonResponse.SalaryResponse(
              occupation.getEntrySalaryAvg(), occupation.getMidSalaryAvg(), "VND")));
    }
    return result;
  }

  private static List<Long> parseIds(String raw) {
    if (raw == null || raw.isBlank()) throw invalidIds();
    String[] tokens = raw.split(",", -1);
    if (tokens.length < 2 || tokens.length > 4) throw invalidIds();
    LinkedHashSet<Long> ids = new LinkedHashSet<>();
    for (String token : tokens) {
      String value = token.trim();
      if (!value.matches("[0-9]+")) throw invalidIds();
      try {
        long id = Long.parseLong(value);
        if (id <= 0 || !ids.add(id)) throw invalidIds();
      } catch (NumberFormatException ex) {
        throw invalidIds();
      }
    }
    return List.copyOf(ids);
  }

  private static ApiException invalidIds() {
    return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER",
        "occupationIds must contain 2 to 4 unique positive Long IDs separated by commas.");
  }
}
