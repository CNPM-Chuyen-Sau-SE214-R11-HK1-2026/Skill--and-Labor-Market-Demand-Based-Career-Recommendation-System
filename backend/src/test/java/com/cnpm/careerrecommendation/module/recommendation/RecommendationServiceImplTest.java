package com.cnpm.careerrecommendation.module.recommendation;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.cnpm.careerrecommendation.common.dto.PageResponse;
import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.exception.ResourceNotFoundException;
import com.cnpm.careerrecommendation.entity.*;
import com.cnpm.careerrecommendation.module.recommendation.dto.RecommendationHistoryItemResponse;
import com.cnpm.careerrecommendation.module.recommendation.service.*;
import com.cnpm.careerrecommendation.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.Consumer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class RecommendationServiceImplTest {
  @Mock UserSkillRepository userskills;
  @Mock CandidateProfileRepository profiles;
  @Mock OccupationRepository occupations;
  @Mock OccupationSkillRepository occSkills;
  @Mock MarketDemandIndicatorRepository indicators;
  @Mock RecommendationLogRepository logs;
  @Mock EntityManager entityManager;
  private RecommendationServiceImpl service;
  private User owner;
  private final ObjectMapper mapper = new ObjectMapper();

  @BeforeEach
  void setup() {
    owner = new User();
    owner.setId(7L);
    service =
        new RecommendationServiceImpl(
            new RecommendationEngine(),
            userskills,
            profiles,
            occupations,
            occSkills,
            indicators,
            logs,
            entityManager,
            mapper);
  }

  @Test
  @DisplayName("Recommendations batch-fetch, rank Top-N, lock user, and save exactly one JSON audit log with fingerprint")
  void recommendations() throws Exception {
    Skill s = skill(1L, "Java");
    UserSkill us = userSkill(s);
    Occupation low = occ(2L, "Low"), high = occ(1L, "High");
    when(userskills.findByUserId(7L)).thenReturn(List.of(us));
    when(profiles.findByUserId(7L)).thenReturn(Optional.empty());
    when(occupations.findAllWithGroup()).thenReturn(List.of(low, high));
    when(occSkills.findByOccupationIdInWithSkills(List.of(2L, 1L)))
        .thenReturn(
            List.of(
                new OccupationSkill(low, s, BigDecimal.ONE, true),
                new OccupationSkill(high, s, BigDecimal.ONE, true)));
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(2L, 1L)))
        .thenReturn(
            List.of(
                new MarketDemandIndicator(low, "NATIONAL", new BigDecimal("20"), LocalDate.now()),
                new MarketDemandIndicator(
                    high, "NATIONAL", new BigDecimal("90"), LocalDate.now())));
    when(entityManager.find(User.class, 7L, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);
    var result = service.getRecommendations(7L, 10);
    assertEquals(1L, result.get(0).occupationId());
    assertEquals(92.0, result.get(0).finalScore());
    verify(userskills).findByUserId(7L);
    verify(occupations).findAllWithGroup();
    verify(occSkills).findByOccupationIdInWithSkills(List.of(2L, 1L));
    verify(indicators).findLatestSnapshotsByOccupationIds(List.of(2L, 1L));
    verify(occSkills, never()).findByOccupationId(anyLong());

    InOrder inOrder = inOrder(entityManager, logs);
    inOrder.verify(entityManager).find(User.class, 7L, LockModeType.PESSIMISTIC_WRITE);
    inOrder.verify(logs).findFirstByUserIdOrderByRecommendationDateDescIdDesc(7L);
    var captor = ArgumentCaptor.forClass(RecommendationLog.class);
    inOrder.verify(logs).saveAndFlush(captor.capture());

    assertEquals(owner, captor.getValue().getUser());
    assertEquals(high, captor.getValue().getOccupation());
    assertEquals(new BigDecimal("92.00"), captor.getValue().getMatchScore());
    JsonNode json = mapper.readTree(captor.getValue().getInputSnapshotJson());
    assertEquals(10, json.get("limit").asInt());
    assertEquals(1, json.get("topRecommendations").get(0).get("occupationId").asLong());
    assertTrue(json.path("fingerprint").isTextual());
    assertEquals(64, json.path("fingerprint").asText().length());
  }

  @Test
  @DisplayName("Skips saving audit log when repeated run produces identical deterministic fingerprint regardless of input order")
  void skipsDuplicateRecommendationLogWhenFingerprintMatches() {
    Skill javaSkill = skill(1L, "Java");
    Skill sqlSkill = skill(2L, "SQL");
    Occupation high = occ(1L, "High");
    Occupation low = occ(2L, "Low");
    CandidateProfile profileRun1 = fullProfile(Set.of(2L, 1L));
    CandidateProfile profileRun2 = fullProfile(new LinkedHashSet<>(List.of(1L, 2L)));
    LocalDate snapshotDate = LocalDate.of(2026, 11, 1);
    MarketDemandIndicator lowInd = indicator(10L, low, "NATIONAL", new BigDecimal("20.00"), snapshotDate);
    MarketDemandIndicator highInd = indicator(11L, high, "NATIONAL", new BigDecimal("90.00"), snapshotDate);

    when(occupations.findAllWithGroup()).thenReturn(List.of(low, high));
    when(occSkills.findByOccupationIdInWithSkills(List.of(2L, 1L)))
        .thenReturn(
            List.of(
                new OccupationSkill(low, javaSkill, BigDecimal.ONE, true),
                new OccupationSkill(high, javaSkill, BigDecimal.ONE, true)));
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(2L, 1L)))
        .thenReturn(List.of(lowInd, highInd));
    when(entityManager.find(User.class, 7L, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);

    // Run 1: persist first snapshot and capture it.
    when(userskills.findByUserId(7L))
        .thenReturn(List.of(userSkill(javaSkill, "ADVANCED", new BigDecimal("2.0")), userSkill(sqlSkill, "INTERMEDIATE", new BigDecimal("1.0"))));
    when(profiles.findByUserId(7L)).thenReturn(Optional.of(profileRun1));
    when(logs.findFirstByUserIdOrderByRecommendationDateDescIdDesc(7L)).thenReturn(Optional.empty());

    service.getRecommendations(7L, 10);

    ArgumentCaptor<RecommendationLog> firstCaptor = ArgumentCaptor.forClass(RecommendationLog.class);
    verify(logs, times(1)).saveAndFlush(firstCaptor.capture());
    RecommendationLog savedFirst = firstCaptor.getValue();
    savedFirst.setId(99L);

    // Run 2: same data in reversed skill order and equivalent decimal scale (2.00 vs 2.0) -> skipped.
    when(userskills.findByUserId(7L))
        .thenReturn(List.of(userSkill(sqlSkill, "INTERMEDIATE", new BigDecimal("1.00")), userSkill(javaSkill, "ADVANCED", new BigDecimal("2.00"))));
    when(profiles.findByUserId(7L)).thenReturn(Optional.of(profileRun2));
    when(logs.findFirstByUserIdOrderByRecommendationDateDescIdDesc(7L)).thenReturn(Optional.of(savedFirst));

    var result = service.getRecommendations(7L, 10);

    assertEquals(2, result.size());
    assertEquals(1L, result.get(0).occupationId());
    verify(logs, times(1)).saveAndFlush(any(RecommendationLog.class));
  }

  @Test
  @DisplayName("Always saves a new audit log when legacy snapshot has no fingerprint or malformed JSON")
  void savesRecommendationLogWhenLegacySnapshotLacksFingerprintOrIsMalformed() {
    Skill javaSkill = skill(1L, "Java");
    Occupation high = occ(1L, "High");
    when(userskills.findByUserId(7L)).thenReturn(List.of(userSkill(javaSkill)));
    when(profiles.findByUserId(7L)).thenReturn(Optional.empty());
    when(occupations.findAllWithGroup()).thenReturn(List.of(high));
    when(occSkills.findByOccupationIdInWithSkills(List.of(1L)))
        .thenReturn(List.of(new OccupationSkill(high, javaSkill, BigDecimal.ONE, true)));
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(1L)))
        .thenReturn(List.of(indicator(11L, high, "NATIONAL", new BigDecimal("90"), LocalDate.of(2026, 11, 1))));
    when(entityManager.find(User.class, 7L, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);

    List<String> legacyOrBrokenSnapshots =
        List.of(
            "{\"limit\":10,\"userSkillIds\":[1],\"topRecommendations\":[{\"rank\":1,\"occupationId\":1,\"finalScore\":92.0}]}",
            "{\"limit\":10,\"fingerprint\":12345}",
            "{broken-json");

    for (String snapshotJson : legacyOrBrokenSnapshots) {
      RecommendationLog latest =
          new RecommendationLog(owner, high, new BigDecimal("92.00"), 0, snapshotJson);
      latest.setId(100L);
      when(logs.findFirstByUserIdOrderByRecommendationDateDescIdDesc(7L))
          .thenReturn(Optional.of(latest));

      service.getRecommendations(7L, 10);
    }

    verify(logs, times(legacyOrBrokenSnapshots.size())).saveAndFlush(any(RecommendationLog.class));
  }

  @Test
  @DisplayName("Saves a new log whenever skill proficiency, skill years, any profile preference, priority, or LMI changes")
  void savesNewLogOnEveryRelevantInputOrLmiChange() {
    Skill javaSkill = skill(1L, "Java");
    Occupation high = occ(1L, "High");
    Occupation low = occ(2L, "Low");
    LocalDate baseDate = LocalDate.of(2026, 11, 1);

    when(occupations.findAllWithGroup()).thenReturn(List.of(low, high));
    when(occSkills.findByOccupationIdInWithSkills(List.of(2L, 1L)))
        .thenReturn(
            List.of(
                new OccupationSkill(low, javaSkill, BigDecimal.ONE, true),
                new OccupationSkill(high, javaSkill, BigDecimal.ONE, true)));
    when(entityManager.find(User.class, 7L, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);

    // Baseline run
    when(userskills.findByUserId(7L)).thenReturn(List.of(userSkill(javaSkill, "ADVANCED", new BigDecimal("2.0"))));
    when(profiles.findByUserId(7L)).thenReturn(Optional.of(fullProfile(Set.of(1L))));
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(2L, 1L)))
        .thenReturn(List.of(
            indicator(10L, low, "NATIONAL", new BigDecimal("50.00"), baseDate),
            indicator(11L, high, "NATIONAL", new BigDecimal("90.00"), baseDate)));
    when(logs.findFirstByUserIdOrderByRecommendationDateDescIdDesc(7L)).thenReturn(Optional.empty());

    service.getRecommendations(7L, 10);
    ArgumentCaptor<RecommendationLog> baseCaptor = ArgumentCaptor.forClass(RecommendationLog.class);
    verify(logs, times(1)).saveAndFlush(baseCaptor.capture());
    RecommendationLog baselineLog = baseCaptor.getValue();
    baselineLog.setId(200L);
    when(logs.findFirstByUserIdOrderByRecommendationDateDescIdDesc(7L)).thenReturn(Optional.of(baselineLog));

    // Exact repeat does not save
    service.getRecommendations(7L, 10);
    int expectedSaves = 1;
    verify(logs, times(expectedSaves)).saveAndFlush(any(RecommendationLog.class));

    // 1. Change proficiency level (ADVANCED -> EXPERT keeps finalScore identical at 1.0 weight, yet must still log!)
    when(userskills.findByUserId(7L)).thenReturn(List.of(userSkill(javaSkill, "EXPERT", new BigDecimal("2.0"))));
    service.getRecommendations(7L, 10);
    expectedSaves++;
    verify(logs, times(expectedSaves)).saveAndFlush(any(RecommendationLog.class));

    // 2. Change skill yearsOfExperience
    when(userskills.findByUserId(7L)).thenReturn(List.of(userSkill(javaSkill, "ADVANCED", new BigDecimal("4.5"))));
    service.getRecommendations(7L, 10);
    expectedSaves++;
    verify(logs, times(expectedSaves)).saveAndFlush(any(RecommendationLog.class));

    // Restore baseline skills for profile field mutation tests
    when(userskills.findByUserId(7L)).thenReturn(List.of(userSkill(javaSkill, "ADVANCED", new BigDecimal("2.0"))));

    // 3. Mutate each profile preference field & recommendationPriority individually
    List<Consumer<CandidateProfile>> profileMutations = List.of(
        p -> p.setYearsOfExperience(new BigDecimal("5.0")),
        p -> p.setExpectedSalaryMin(new BigDecimal("25000000")),
        p -> p.setExpectedSalaryMax(new BigDecimal("45000000")),
        p -> p.setSalaryCurrency(CandidateProfile.SALARY_CURRENCY_USD),
        p -> p.setSalaryPeriod(CandidateProfile.SALARY_PERIOD_YEAR),
        p -> p.setPreferredLocation("Thành phố Hà Nội"),
        p -> p.setPreferredProvinceCode("01"),
        p -> p.setPreferredWorkMode(CandidateProfile.WORK_MODE_REMOTE),
        p -> p.setTargetIndustry("Tài chính"),
        p -> p.setTargetOccupationIds(Set.of(1L, 2L)),
        p -> p.setRecommendationPriority(CandidateProfile.PRIORITY_MARKET_DEMAND));

    for (Consumer<CandidateProfile> mutation : profileMutations) {
      CandidateProfile mutated = fullProfile(Set.of(1L));
      mutation.accept(mutated);
      when(profiles.findByUserId(7L)).thenReturn(Optional.of(mutated));
      service.getRecommendations(7L, 10);
      expectedSaves++;
      verify(logs, times(expectedSaves)).saveAndFlush(any(RecommendationLog.class));
    }

    // Restore baseline profile for LMI mutation tests
    when(profiles.findByUserId(7L)).thenReturn(Optional.of(fullProfile(Set.of(1L))));

    // 4a. LMI indicator ID changes even if score/region/date stay identical
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(2L, 1L)))
        .thenReturn(List.of(
            indicator(10L, low, "NATIONAL", new BigDecimal("50.00"), baseDate),
            indicator(999L, high, "NATIONAL", new BigDecimal("90.00"), baseDate)));
    service.getRecommendations(7L, 10);
    expectedSaves++;
    verify(logs, times(expectedSaves)).saveAndFlush(any(RecommendationLog.class));

    // 4b. LMI snapshotDate changes with same rounded finalScore
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(2L, 1L)))
        .thenReturn(List.of(
            indicator(10L, low, "NATIONAL", new BigDecimal("50.00"), baseDate),
            indicator(11L, high, "NATIONAL", new BigDecimal("90.00"), baseDate.plusDays(1))));
    service.getRecommendations(7L, 10);
    expectedSaves++;
    verify(logs, times(expectedSaves)).saveAndFlush(any(RecommendationLog.class));

    // 4c. LMI demandScore changes slightly (90.00 -> 90.05, rounded finalScore unchanged)
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(2L, 1L)))
        .thenReturn(List.of(
            indicator(10L, low, "NATIONAL", new BigDecimal("50.00"), baseDate),
            indicator(11L, high, "NATIONAL", new BigDecimal("90.05"), baseDate)));
    service.getRecommendations(7L, 10);
    expectedSaves++;
    verify(logs, times(expectedSaves)).saveAndFlush(any(RecommendationLog.class));

    // 4d. LMI indicator removed (null indicator vs neutral 50.0 indicator)
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(2L, 1L)))
        .thenReturn(List.of(
            indicator(11L, high, "NATIONAL", new BigDecimal("90.00"), baseDate)));
    service.getRecommendations(7L, 10);
    expectedSaves++;
    verify(logs, times(expectedSaves)).saveAndFlush(any(RecommendationLog.class));

    // 5. Limit change
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(2L, 1L)))
        .thenReturn(List.of(
            indicator(10L, low, "NATIONAL", new BigDecimal("50.00"), baseDate),
            indicator(11L, high, "NATIONAL", new BigDecimal("90.00"), baseDate)));
    service.getRecommendations(7L, 5);
    expectedSaves++;
    verify(logs, times(expectedSaves)).saveAndFlush(any(RecommendationLog.class));
  }

  @Test
  @DisplayName("Recommendations normalize preferredProvinceCode when building MarketEvidence")
  void recommendationsNormalizePreferredProvinceCodeForMarketEvidence() {
    Skill javaSkill = skill(1L, "Java");
    Occupation hcmcMatch = occ(1L, "HCMC Match");
    Occupation nationalFallback = occ(2L, "National Fallback");
    Occupation noMarketData = occ(3L, "No Market Data");
    CandidateProfile profile = new CandidateProfile(owner);
    profile.setPreferredProvinceCode("79");
    profile.setPreferredLocation("Thành phố Hồ Chí Minh");
    LocalDate snapshotDate = LocalDate.of(2026, 11, 1);

    when(userskills.findByUserId(7L)).thenReturn(List.of(userSkill(javaSkill)));
    when(profiles.findByUserId(7L)).thenReturn(Optional.of(profile));
    when(occupations.findAllWithGroup())
        .thenReturn(List.of(hcmcMatch, nationalFallback, noMarketData));
    when(occSkills.findByOccupationIdInWithSkills(List.of(1L, 2L, 3L)))
        .thenReturn(
            List.of(
                new OccupationSkill(hcmcMatch, javaSkill, BigDecimal.ONE, true),
                new OccupationSkill(nationalFallback, javaSkill, BigDecimal.ONE, true),
                new OccupationSkill(noMarketData, javaSkill, BigDecimal.ONE, true)));
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(1L, 2L, 3L)))
        .thenReturn(
            List.of(
                indicator(10L, hcmcMatch, "HCMC", new BigDecimal("88.00"), snapshotDate),
                indicator(11L, hcmcMatch, "NATIONAL", new BigDecimal("80.00"), snapshotDate),
                indicator(12L, nationalFallback, "NATIONAL", new BigDecimal("70.00"), snapshotDate)));
    when(entityManager.find(User.class, 7L, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);
    when(logs.findFirstByUserIdOrderByRecommendationDateDescIdDesc(7L))
        .thenReturn(Optional.empty());

    var result = service.getRecommendations(7L, 10);
    var byOccupationId =
        result.stream()
            .collect(
                java.util.stream.Collectors.toMap(
                    r -> r.occupationId(), java.util.function.Function.identity()));

    var matchedEvidence = byOccupationId.get(1L).marketEvidence();
    assertEquals("HCMC", matchedEvidence.region());
    assertFalse(matchedEvidence.fallbackRegion());

    var fallbackEvidence = byOccupationId.get(2L).marketEvidence();
    assertEquals("NATIONAL", fallbackEvidence.region());
    assertTrue(fallbackEvidence.fallbackRegion());

    var missingEvidence = byOccupationId.get(3L).marketEvidence();
    assertEquals("NONE", missingEvidence.origin());
    assertEquals("UNAVAILABLE", missingEvidence.status());
    assertFalse(missingEvidence.fallbackRegion());
  }

  @Test
  @DisplayName("previewRecommendations does not lock user or write audit logs")
  void previewRecommendationsDoesNotLockOrSaveLog() {
    Skill javaSkill = skill(1L, "Java");
    Occupation high = occ(1L, "High");
    when(userskills.findByUserId(7L)).thenReturn(List.of(userSkill(javaSkill)));
    when(profiles.findByUserId(7L)).thenReturn(Optional.empty());
    when(occupations.findAllWithGroup()).thenReturn(List.of(high));
    when(occSkills.findByOccupationIdInWithSkills(List.of(1L)))
        .thenReturn(List.of(new OccupationSkill(high, javaSkill, BigDecimal.ONE, true)));
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(1L))).thenReturn(List.of());

    var result = service.previewRecommendations(7L, 5);

    assertEquals(1, result.size());
    verifyNoInteractions(entityManager, logs);
  }

  @Test
  @DisplayName("Recommendations count required skills only, retain weighted scoring, and allow no group")
  void recommendationsCountOnlyRequiredSkillsForUngroupedOccupation() {
    Skill requiredMatched = skill(1L, "Required matched");
    Skill requiredMissing = skill(2L, "Required missing");
    Skill optionalMatched = skill(3L, "Optional matched");
    Occupation ungrouped = occ(1L, "Ungrouped occupation");
    when(userskills.findByUserId(7L)).thenReturn(List.of(userSkill(requiredMatched), userSkill(optionalMatched)));
    when(profiles.findByUserId(7L)).thenReturn(Optional.empty());
    when(occupations.findAllWithGroup()).thenReturn(List.of(ungrouped));
    when(occSkills.findByOccupationIdInWithSkills(List.of(1L)))
        .thenReturn(
            List.of(
                new OccupationSkill(ungrouped, requiredMatched, BigDecimal.ONE, true),
                new OccupationSkill(ungrouped, requiredMissing, BigDecimal.ONE, true),
                new OccupationSkill(ungrouped, optionalMatched, BigDecimal.ONE, false)));
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(1L))).thenReturn(List.of());
    when(entityManager.find(User.class, 7L, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);

    var result = service.getRecommendations(7L, 10);

    assertEquals(1, result.size());
    assertNull(result.get(0).groupName());
    assertEquals(1, result.get(0).matchedSkillsCount());
    assertEquals(2, result.get(0).totalRequiredSkillsCount());
    assertEquals(
        "1 of 2 required skills matched; demand and preference fit: 50.0 and 50.0.",
        result.get(0).explanation());
    assertEquals(66.7, result.get(0).scoreBreakdown().skillMatchPct());
  }

  @Test
  @DisplayName("No declared skills raises bad request without audit log")
  void noSkills() {
    when(userskills.findByUserId(7L)).thenReturn(List.of());
    ApiException e = assertThrows(ApiException.class, () -> service.getRecommendations(7L, 10));
    assertEquals(HttpStatus.BAD_REQUEST, e.getStatus());
    assertEquals("NO_SKILLS_DECLARED", e.getErrorCode());
    verifyNoInteractions(logs);
  }

  @Test
  @DisplayName("Limits outside one through fifty are rejected")
  void invalidLimits() {
    for (int limit : List.of(0, 51)) {
      ApiException e =
          assertThrows(ApiException.class, () -> service.getRecommendations(7L, limit));
      assertEquals("INVALID_LIMIT", e.getErrorCode());
    }
    verifyNoInteractions(userskills, logs);
  }

  @Test
  @DisplayName("Skill gap partitions required and optional skills and computes percentage")
  void skillGap() {
    Skill a = skill(1L, "Java"), b = skill(2L, "SQL"), c = skill(3L, "Git");
    Occupation o = occ(1L, "Engineer");
    when(occupations.findById(1L)).thenReturn(Optional.of(o));
    when(userskills.findByUserId(7L)).thenReturn(List.of(userSkill(a)));
    when(occSkills.findByOccupationIdWithSkills(1L))
        .thenReturn(
            List.of(
                new OccupationSkill(o, a, new BigDecimal("1.00"), true),
                new OccupationSkill(o, b, new BigDecimal("0.80"), true),
                new OccupationSkill(o, c, new BigDecimal("0.40"), false)));
    var gap = service.getSkillGap(7L, 1L);
    assertEquals(45.5, gap.matchPercentage());
    assertEquals(1, gap.matchedSkills().size());
    assertEquals(1, gap.missingEssentialSkills().size());
    assertEquals("CRITICAL", gap.missingEssentialSkills().get(0).priority());
    assertEquals(
        "Develop this required skill (CRITICAL priority; importance weight 0.80) to improve your match for this occupation.",
        gap.missingEssentialSkills().get(0).recommendationNote());
    assertEquals(1, gap.missingOptionalSkills().size());
    assertEquals(
        "Develop this optional skill (MEDIUM priority; importance weight 0.40) to improve your match for this occupation.",
        gap.missingOptionalSkills().get(0).recommendationNote());
  }

  @Test
  @DisplayName("Missing occupation raises not found")
  void occupationMissing() {
    when(occupations.findById(4L)).thenReturn(Optional.empty());
    assertThrows(ResourceNotFoundException.class, () -> service.getSkillGap(7L, 4L));
  }

  @Test
  @DisplayName("No user skills yields zero match and all occupation skills missing")
  void emptyGap() {
    Skill s = skill(1L, "Java");
    Occupation o = occ(1L, "Engineer");
    when(occupations.findById(1L)).thenReturn(Optional.of(o));
    when(userskills.findByUserId(7L)).thenReturn(List.of());
    when(occSkills.findByOccupationIdWithSkills(1L))
        .thenReturn(List.of(new OccupationSkill(o, s, BigDecimal.ONE, true)));
    var gap = service.getSkillGap(7L, 1L);
    assertEquals(0, gap.matchPercentage());
    assertTrue(gap.matchedSkills().isEmpty());
    assertEquals(1, gap.missingEssentialSkills().size());
  }

  @Test
  @DisplayName("History queries newest-first paginated logs and parses JSON snapshot")
  void historyReturnsNewestFirstPageMappedFromLogs() {
    OccupationGroup group = new OccupationGroup("15-0000", "Information Technology", null);
    Occupation o = new Occupation("SOC-15-1252", "Software Developer", "IT", group);
    o.setId(101L);
    OffsetDateTime recDate = OffsetDateTime.parse("2026-11-25T10:15:30Z");
    OffsetDateTime created = OffsetDateTime.parse("2026-11-25T10:15:31Z");
    RecommendationLog log =
        new RecommendationLog(
            null,
            o,
            new BigDecimal("88.50"),
            2,
            "{\"limit\":10,\"userSkillIds\":[1,2]}");
    log.setId(55L);
    log.setRecommendationDate(recDate);
    log.setCreatedAt(created);

    when(logs.findHistoryByUserId(eq(7L), any(Pageable.class)))
        .thenReturn(new PageImpl<>(List.of(log), PageRequest.of(0, 20), 1));

    PageResponse<RecommendationHistoryItemResponse> page =
        service.getRecommendationHistory(7L, 0, 20);

    ArgumentCaptor<Pageable> pageableCaptor = ArgumentCaptor.forClass(Pageable.class);
    verify(logs).findHistoryByUserId(eq(7L), pageableCaptor.capture());
    Pageable captured = pageableCaptor.getValue();
    assertEquals(0, captured.getPageNumber());
    assertEquals(20, captured.getPageSize());
    assertEquals(
        List.of(Sort.Order.desc("recommendationDate"), Sort.Order.desc("id")),
        captured.getSort().toList());

    assertEquals(1, page.content().size());
    assertEquals(0, page.pageNumber());
    assertEquals(20, page.pageSize());
    assertEquals(1L, page.totalElements());
    assertEquals(1, page.totalPages());
    assertTrue(page.last());

    RecommendationHistoryItemResponse item = page.content().get(0);
    assertEquals(55L, item.id());
    assertEquals(101L, item.occupationId());
    assertEquals("SOC-15-1252", item.occupationCode());
    assertEquals("Software Developer", item.occupationTitle());
    assertEquals("Information Technology", item.groupName());
    assertEquals(new BigDecimal("88.50"), item.matchScore());
    assertEquals(2, item.skillGapCount());
    assertEquals(Instant.parse("2026-11-25T10:15:30Z"), item.recommendationDate());
    assertEquals(Instant.parse("2026-11-25T10:15:31Z"), item.createdAt());
    assertNotNull(item.inputSnapshot());
    assertEquals(10, item.inputSnapshot().get("limit").asInt());
    assertEquals(1, item.inputSnapshot().get("userSkillIds").get(0).asInt());
  }

  @Test
  @DisplayName("History safely handles null group, null/blank snapshot, and malformed JSON")
  void historyHandlesNullGroupNullSnapshotAndMalformedSnapshot() {
    Occupation o = occ(102L, "Systems Analyst");
    RecommendationLog nullSnapshot =
        new RecommendationLog(null, o, new BigDecimal("70.00"), 1, null);
    nullSnapshot.setId(1L);
    RecommendationLog blankSnapshot =
        new RecommendationLog(null, o, new BigDecimal("75.00"), null, "   ");
    blankSnapshot.setId(2L);
    blankSnapshot.setSkillGapCount(null);
    RecommendationLog malformedSnapshot =
        new RecommendationLog(null, o, new BigDecimal("80.00"), 0, "{not-valid-json");
    malformedSnapshot.setId(3L);

    when(logs.findHistoryByUserId(eq(7L), any(Pageable.class)))
        .thenReturn(
            new PageImpl<>(
                List.of(nullSnapshot, blankSnapshot, malformedSnapshot),
                PageRequest.of(0, 20),
                3));

    PageResponse<RecommendationHistoryItemResponse> page =
        service.getRecommendationHistory(7L, 0, 20);

    assertEquals(3, page.content().size());
    assertNull(page.content().get(0).groupName());
    assertNull(page.content().get(0).inputSnapshot());
    assertEquals(0, page.content().get(1).skillGapCount());
    assertNull(page.content().get(1).inputSnapshot());
    assertNull(page.content().get(2).inputSnapshot());
  }

  @Test
  @DisplayName("History returns empty PageResponse when candidate has no logs")
  void historyReturnsEmptyPageWhenNoLogsExist() {
    when(logs.findHistoryByUserId(eq(7L), any(Pageable.class)))
        .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 20), 0));

    PageResponse<RecommendationHistoryItemResponse> page =
        service.getRecommendationHistory(7L, 0, 20);

    assertTrue(page.content().isEmpty());
    assertEquals(0L, page.totalElements());
    assertEquals(0, page.totalPages());
    assertTrue(page.last());
  }

  @Test
  @DisplayName("History rejects invalid page, size bounds, and offset overflow before querying repository")
  void historyRejectsInvalidPagination() {
    for (int[] pair : new int[][] {{-1, 20}, {0, 0}, {0, 101}, {107374183, 20}}) {
      ApiException ex =
          assertThrows(
              ApiException.class,
              () -> service.getRecommendationHistory(7L, pair[0], pair[1]));
      assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
      assertEquals("INVALID_PAGINATION", ex.getErrorCode());
    }
    verifyNoInteractions(logs);
  }

  @Test
  @DisplayName("History rejects null userId before querying repository")
  void historyRejectsNullUserId() {
    ApiException ex =
        assertThrows(
            ApiException.class, () -> service.getRecommendationHistory(null, 0, 20));
    assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
    assertEquals("UNAUTHORIZED", ex.getErrorCode());
    verifyNoInteractions(logs);
  }

  @Test
  @DisplayName("History queries strictly scope by authenticated userId")
  void historyScopesStrictlyToRequestedUserId() {
    when(logs.findHistoryByUserId(anyLong(), any(Pageable.class)))
        .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 10), 0));

    service.getRecommendationHistory(7L, 0, 10);
    service.getRecommendationHistory(8L, 1, 5);

    verify(logs).findHistoryByUserId(eq(7L), any(Pageable.class));
    verify(logs).findHistoryByUserId(eq(8L), any(Pageable.class));
  }

  private static Skill skill(Long id, String name) {
    Skill s = new Skill(name, name, "TECHNICAL", null);
    s.setId(id);
    return s;
  }

  private static UserSkill userSkill(Skill skill) {
    return userSkill(skill, "EXPERT", BigDecimal.ONE);
  }

  private static UserSkill userSkill(Skill skill, String proficiencyLevel, BigDecimal years) {
    UserSkill u = new UserSkill();
    u.setSkill(skill);
    u.setProficiencyLevel(proficiencyLevel);
    u.setYearsOfExperience(years);
    return u;
  }

  private CandidateProfile fullProfile(Set<Long> targetOccupationIds) {
    CandidateProfile p = new CandidateProfile(owner);
    p.setYearsOfExperience(new BigDecimal("3.0"));
    p.setExpectedSalaryMin(new BigDecimal("20000000"));
    p.setExpectedSalaryMax(new BigDecimal("35000000"));
    p.setSalaryCurrency(CandidateProfile.SALARY_CURRENCY_VND);
    p.setSalaryPeriod(CandidateProfile.SALARY_PERIOD_MONTH);
    p.setPreferredLocation("Thành phố Hồ Chí Minh");
    p.setPreferredProvinceCode("79");
    p.setPreferredWorkMode(CandidateProfile.WORK_MODE_HYBRID);
    p.setTargetIndustry("Công nghệ Thông tin");
    p.setTargetOccupationIds(targetOccupationIds);
    p.setRecommendationPriority(CandidateProfile.PRIORITY_BALANCED);
    return p;
  }

  private static MarketDemandIndicator indicator(
      Long id, Occupation occ, String region, BigDecimal demandScore, LocalDate snapshotDate) {
    MarketDemandIndicator m = new MarketDemandIndicator(occ, region, demandScore, snapshotDate);
    m.setId(id);
    return m;
  }

  private static Occupation occ(Long id, String title) {
    Occupation o = new Occupation("C" + id, title, null, null);
    o.setId(id);
    return o;
  }
}
