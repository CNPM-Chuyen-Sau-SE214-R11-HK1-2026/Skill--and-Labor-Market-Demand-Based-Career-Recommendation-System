package com.cnpm.careerrecommendation.module.recommendation.service;

import com.cnpm.careerrecommendation.common.dto.PageResponse;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.exception.ResourceNotFoundException;
import com.cnpm.careerrecommendation.common.repository.UserRepository;
import com.cnpm.careerrecommendation.entity.*;
import com.cnpm.careerrecommendation.module.recommendation.dto.*;
import com.cnpm.careerrecommendation.repository.*;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RecommendationServiceImpl implements RecommendationService {
  private static final Logger LOG = LoggerFactory.getLogger(RecommendationServiceImpl.class);
  private static final String FORMULA = "0.6 * SkillMatch + 0.3 * DemandScore + 0.1 * PrefMatch";
  private static final String SNAPSHOT_FIELD_LIMIT = "limit";
  private static final String SNAPSHOT_FIELD_USER_SKILL_IDS = "userSkillIds";
  private static final String SNAPSHOT_FIELD_TOP_RECOMMENDATIONS = "topRecommendations";
  private static final String SNAPSHOT_FIELD_RANK = "rank";
  private static final String SNAPSHOT_FIELD_OCCUPATION_ID = "occupationId";
  private static final String SNAPSHOT_FIELD_FINAL_SCORE = "finalScore";
  private static final int MAX_HISTORY_PAGE_SIZE = 100;
  private static final Sort HISTORY_SORT =
      Sort.by(Sort.Order.desc("recommendationDate"), Sort.Order.desc("id"));
  private final RecommendationEngine engine;
  private final UserSkillRepository userSkills;
  private final CandidateProfileRepository profiles;
  private final OccupationRepository occupations;
  private final OccupationSkillRepository occupationSkills;
  private final MarketDemandIndicatorRepository indicators;
  private final RecommendationLogRepository logs;
  private final UserRepository users;
  private final ObjectMapper mapper;

  public RecommendationServiceImpl(
      RecommendationEngine engine,
      UserSkillRepository userSkills,
      CandidateProfileRepository profiles,
      OccupationRepository occupations,
      OccupationSkillRepository occupationSkills,
      MarketDemandIndicatorRepository indicators,
      RecommendationLogRepository logs,
      UserRepository users,
      ObjectMapper mapper) {
    this.engine = engine;
    this.userSkills = userSkills;
    this.profiles = profiles;
    this.occupations = occupations;
    this.occupationSkills = occupationSkills;
    this.indicators = indicators;
    this.logs = logs;
    this.users = users;
    this.mapper = mapper;
  }

  @Override
  @Transactional
  public List<RecommendationResponse> getRecommendations(Long userId, int limit) {
    return calculateRecommendations(userId, limit, true);
  }

  @Override
  @Transactional(readOnly = true)
  public List<RecommendationResponse> previewRecommendations(Long userId, int limit) {
    return calculateRecommendations(userId, limit, false);
  }

  private List<RecommendationResponse> calculateRecommendations(
      Long userId, int limit, boolean recordHistory) {
    validateLimit(limit);
    List<UserSkill> mine = userSkills.findByUserId(userId);
    if (mine.isEmpty())
      throw new ApiException(
          HttpStatus.BAD_REQUEST,
          "NO_SKILLS_DECLARED",
          "Please add at least one skill to your profile before requesting recommendations.");
    CandidateProfile profile = profiles.findByUserId(userId).orElse(null);
    List<Occupation> all = occupations.findAllWithGroup();
    if (all.isEmpty()) return List.of();
    List<Long> ids = all.stream().map(Occupation::getId).toList();
    Map<Long, List<OccupationSkill>> byOccupation =
        occupationSkills.findByOccupationIdInWithSkills(ids).stream()
            .collect(Collectors.groupingBy(s -> s.getOccupation().getId()));
    Map<Long, List<MarketDemandIndicator>> byIndicator =
        indicators.findLatestSnapshotsByOccupationIds(ids).stream()
            .collect(Collectors.groupingBy(i -> i.getOccupation().getId()));
    List<RecommendationEngine.Ranked> ranked =
        all.stream()
            .map(
                o -> {
                  List<OccupationSkill> skills = byOccupation.getOrDefault(o.getId(), List.of());
                  return new RecommendationEngine.Ranked(
                      o,
                      engine.score(
                          o, mine, skills, profile, byIndicator.getOrDefault(o.getId(), List.of())),
                      skills);
                })
            .sorted(RecommendationEngine.rankingOrder())
            .limit(limit)
            .toList();
    List<RecommendationResponse> result = new ArrayList<>();
    int rank = 1;
    for (var r : ranked) {
      var o = r.occupation();
      var score = r.score();
      List<OccupationSkill> requiredSkills = requiredSkills(r.skills());
      long matched = matchedRequiredSkills(mine, requiredSkills);
      String group = o.getGroup() == null ? null : o.getGroup().getName();
      String growth =
          r.score().indicator() == null || r.score().indicator().getGrowthRatePct() == null
              ? "N/A"
              : (r.score().indicator().getGrowthRatePct().signum() > 0 ? "+" : "")
                  + RecommendationEngine.round1(
                      r.score().indicator().getGrowthRatePct().doubleValue())
                  + "%";
      result.add(
          new RecommendationResponse(
              rank++,
              o.getId(),
              o.getCode(),
              o.getTitle(),
              group,
              RecommendationEngine.round1(score.finalScore()),
              new ScoreBreakdownResponse(
                  RecommendationEngine.round1(score.skillMatchPct()),
                  RecommendationEngine.round1(score.demandScore()),
                  RecommendationEngine.round1(score.preferenceMatchPct()),
                  FORMULA),
              growth,
              (int) matched,
              requiredSkills.size(),
              matched
                  + " of "
                  + requiredSkills.size()
                  + " required skills matched; demand and preference fit: "
                  + RecommendationEngine.round1(score.demandScore())
                  + " and "
                  + RecommendationEngine.round1(score.preferenceMatchPct())
                  + ".",
              com.cnpm.careerrecommendation.module.lmi.dto.MarketEvidence.describe(score.indicator(),
                  profile == null ? null : profile.getPreferredLocation())));
    }
    if (recordHistory && !ranked.isEmpty()) saveLog(userId, limit, mine, ranked);
    return result;
  }

  private void saveLog(
      Long userId, int limit, List<UserSkill> mine, List<RecommendationEngine.Ranked> ranked) {
    Optional<RecommendationLog> latestLog =
        logs.findFirstByUserIdOrderByRecommendationDateDescIdDesc(userId);
    if (latestLog.isPresent() && isSameSnapshot(latestLog.get(), limit, mine, ranked)) {
      return;
    }
    var first = ranked.get(0);
    int matched = (int) matchedRequiredSkills(mine, first.skills());
    int requiredCount = requiredSkills(first.skills()).size();
    Map<String, Object> snapshot = new LinkedHashMap<>();
    snapshot.put(SNAPSHOT_FIELD_LIMIT, limit);
    snapshot.put(
        SNAPSHOT_FIELD_USER_SKILL_IDS, mine.stream().map(s -> s.getSkill().getId()).toList());
    List<Map<String, Object>> topRecommendations = new ArrayList<>(ranked.size());
    for (int i = 0; i < ranked.size(); i++) {
      var r = ranked.get(i);
      topRecommendations.add(
          Map.of(
              SNAPSHOT_FIELD_RANK,
              i + 1,
              SNAPSHOT_FIELD_OCCUPATION_ID,
              r.occupation().getId(),
              SNAPSHOT_FIELD_FINAL_SCORE,
              RecommendationEngine.round1(r.score().finalScore())));
    }
    snapshot.put(SNAPSHOT_FIELD_TOP_RECOMMENDATIONS, topRecommendations);
    try {
      logs.save(
          new RecommendationLog(
              users.getReferenceById(userId),
              first.occupation(),
              BigDecimal.valueOf(RecommendationEngine.clamp(first.score().finalScore()))
                  .setScale(2, RoundingMode.HALF_UP),
              requiredCount - matched,
              mapper.writeValueAsString(snapshot)));
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Could not serialize recommendation audit snapshot", e);
    }
  }

  private boolean isSameSnapshot(
      RecommendationLog latestLog,
      int limit,
      List<UserSkill> mine,
      List<RecommendationEngine.Ranked> ranked) {
    JsonNode previous = parseSnapshot(latestLog.getId(), latestLog.getInputSnapshotJson());
    if (previous == null || !previous.isObject()) {
      return false;
    }
    JsonNode limitNode = previous.get(SNAPSHOT_FIELD_LIMIT);
    if (limitNode == null || !limitNode.canConvertToInt() || limitNode.asInt() != limit) {
      return false;
    }
    JsonNode skillIdsNode = previous.get(SNAPSHOT_FIELD_USER_SKILL_IDS);
    if (skillIdsNode == null || !skillIdsNode.isArray()) {
      return false;
    }
    Set<Long> previousSkillIds = new HashSet<>();
    for (JsonNode idNode : skillIdsNode) {
      if (idNode == null || !idNode.canConvertToLong()) {
        return false;
      }
      previousSkillIds.add(idNode.asLong());
    }
    Set<Long> currentSkillIds =
        mine.stream().map(s -> s.getSkill().getId()).collect(Collectors.toSet());
    if (!previousSkillIds.equals(currentSkillIds)) {
      return false;
    }
    JsonNode topNode = previous.get(SNAPSHOT_FIELD_TOP_RECOMMENDATIONS);
    if (topNode == null || !topNode.isArray() || topNode.size() != ranked.size()) {
      return false;
    }
    for (int i = 0; i < ranked.size(); i++) {
      JsonNode entry = topNode.get(i);
      if (entry == null || !entry.isObject()) {
        return false;
      }
      JsonNode occupationIdNode = entry.get(SNAPSHOT_FIELD_OCCUPATION_ID);
      JsonNode finalScoreNode = entry.get(SNAPSHOT_FIELD_FINAL_SCORE);
      if (occupationIdNode == null
          || !occupationIdNode.canConvertToLong()
          || finalScoreNode == null
          || !finalScoreNode.isNumber()) {
        return false;
      }
      RecommendationEngine.Ranked current = ranked.get(i);
      if (occupationIdNode.asLong() != current.occupation().getId()) {
        return false;
      }
      double currentFinalScore = RecommendationEngine.round1(current.score().finalScore());
      if (!Double.isFinite(finalScoreNode.asDouble())
          || BigDecimal.valueOf(currentFinalScore).compareTo(finalScoreNode.decimalValue()) != 0) {
        return false;
      }
    }
    return true;
  }

  @Override
  @Transactional(readOnly = true)
  public SkillGapResponse getSkillGap(Long userId, Long occupationId) {
    Occupation o =
        occupations
            .findById(occupationId)
            .orElseThrow(() -> new ResourceNotFoundException("Occupation", "id", occupationId));
    List<UserSkill> mine = userSkills.findByUserId(userId);
    List<OccupationSkill> required = occupationSkills.findByOccupationIdWithSkills(occupationId);
    return RecommendationSkillGapMapper.toResponse(engine, o, mine, required);
  }

  @Override
  @Transactional(readOnly = true)
  public PageResponse<RecommendationHistoryItemResponse> getRecommendationHistory(
      Long userId, int page, int size) {
    if (userId == null) {
      throw new ApiException(
          HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authenticated candidate is required.");
    }
    if (page < 0
        || size < 1
        || size > MAX_HISTORY_PAGE_SIZE
        || (long) page * size > Integer.MAX_VALUE) {
      throw new ApiException(
          HttpStatus.BAD_REQUEST,
          "INVALID_PAGINATION",
          "Page must be >= 0, size must be between 1 and "
              + MAX_HISTORY_PAGE_SIZE
              + ", and page offset must fit within 32-bit bounds.");
    }
    Page<RecommendationLog> historyPage =
        logs.findHistoryByUserId(userId, PageRequest.of(page, size, HISTORY_SORT));
    return PageResponse.from(historyPage.map(this::toHistoryItem));
  }

  private RecommendationHistoryItemResponse toHistoryItem(RecommendationLog log) {
    Occupation occupation = log.getOccupation();
    Long occupationId = occupation == null ? null : occupation.getId();
    String occupationCode = occupation == null ? null : occupation.getCode();
    String occupationTitle = occupation == null ? null : occupation.getTitle();
    String groupName =
        occupation == null || occupation.getGroup() == null
            ? null
            : occupation.getGroup().getName();
    int skillGapCount = log.getSkillGapCount() == null ? 0 : log.getSkillGapCount();
    return new RecommendationHistoryItemResponse(
        log.getId(),
        occupationId,
        occupationCode,
        occupationTitle,
        groupName,
        log.getMatchScore(),
        skillGapCount,
        toInstant(log.getRecommendationDate()),
        toInstant(log.getCreatedAt()),
        parseSnapshot(log.getId(), log.getInputSnapshotJson()));
  }

  private static Instant toInstant(OffsetDateTime dateTime) {
    return dateTime == null ? null : dateTime.toInstant();
  }

  private JsonNode parseSnapshot(Long logId, String rawJson) {
    if (rawJson == null || rawJson.isBlank()) {
      return null;
    }
    try {
      return mapper.readTree(rawJson);
    } catch (JsonProcessingException ex) {
      LOG.warn(
          "Could not parse recommendation snapshot JSON for log id={}: {}",
          logId,
          ex.getClass().getSimpleName());
      return null;
    }
  }

  private void validateLimit(int limit) {
    if (limit < 1 || limit > 50)
      throw new ApiException(
          HttpStatus.BAD_REQUEST, "INVALID_LIMIT", "Limit must be between 1 and 50");
  }

  private static List<OccupationSkill> requiredSkills(List<OccupationSkill> skills) {
    return skills.stream().filter(s -> Boolean.TRUE.equals(s.getIsRequired())).toList();
  }

  private static long matchedRequiredSkills(
      List<UserSkill> userSkills, List<OccupationSkill> occupationSkills) {
    Set<Long> userSkillIds =
        userSkills.stream().map(s -> s.getSkill().getId()).collect(Collectors.toSet());
    return requiredSkills(occupationSkills).stream()
        .filter(s -> userSkillIds.contains(s.getSkill().getId()))
        .count();
  }
}
