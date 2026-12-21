package com.cnpm.careerrecommendation.module.recommendation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.entity.*;
import com.cnpm.careerrecommendation.module.recommendation.service.CareerComparisonService;
import com.cnpm.careerrecommendation.module.recommendation.service.RecommendationEngine;
import com.cnpm.careerrecommendation.repository.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;

class CareerComparisonServiceTest {
  private final OccupationRepository occupations = mock(OccupationRepository.class);
  private final OccupationSkillRepository mappings = mock(OccupationSkillRepository.class);
  private final MarketDemandIndicatorRepository indicators = mock(MarketDemandIndicatorRepository.class);
  private final UserSkillRepository userSkills = mock(UserSkillRepository.class);
  private final CandidateProfileRepository profiles = mock(CandidateProfileRepository.class);
  private CareerComparisonService service;

  @BeforeEach
  void setUp() {
    service = new CareerComparisonService(
        new RecommendationEngine(), occupations, mappings, indicators, userSkills, profiles);
  }

  @ParameterizedTest
  @NullAndEmptySource
  @ValueSource(strings = {" ", "1", "1,2,3,4,5", "1,1", "01,1", "0,1", "-1,2", "+1,2",
      "1,a", "1.0,2", "1,", ",1,2", "1,,2", "9223372036854775808,2"})
  void rejectsInvalidListsBeforeAnyDatabaseAccess(String raw) {
    assertThatThrownBy(() -> service.compare(7L, raw))
        .isInstanceOfSatisfying(ApiException.class, ex -> {
          assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
          assertThat(ex.getErrorCode()).isEqualTo("INVALID_PARAMETER");
        });
    verifyNoInteractions(occupations, mappings, indicators, userSkills, profiles);
  }

  @Test
  void reportsEveryUnknownIdInRequestedOrderBeforeCheckingSkills() {
    when(occupations.findByIdInWithGroup(List.of(9L, 2L, 8L))).thenReturn(List.of(occupation(2L)));
    assertThatThrownBy(() -> service.compare(7L, "9,2,8"))
        .isInstanceOfSatisfying(ApiException.class, ex -> {
          assertThat(ex.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
          assertThat(ex.getErrorCode()).isEqualTo("RESOURCE_NOT_FOUND");
          assertThat(ex.getMessage()).contains("[9, 8]");
        });
    verifyNoInteractions(mappings, indicators, userSkills, profiles);
  }

  @Test
  void knownIdsWithoutDeclaredSkillsReturnNoSkillsError() {
    when(occupations.findByIdInWithGroup(List.of(1L, 2L)))
        .thenReturn(List.of(occupation(1L), occupation(2L)));
    when(userSkills.findByUserId(7L)).thenReturn(List.of());
    assertThatThrownBy(() -> service.compare(7L, "1,2"))
        .isInstanceOfSatisfying(ApiException.class,
            ex -> assertThat(ex.getErrorCode()).isEqualTo("NO_SKILLS_DECLARED"));
    verifyNoInteractions(mappings, indicators, profiles);
  }

  @Test
  void preservesInputOrderExactScoreNamesSkillListsAndSourceNulls() {
    Occupation first = occupation(1L), second = occupation(2L);
    first.setEntrySalaryAvg(new BigDecimal("12000000"));
    Skill java = skill(1L, "Java"), sql = skill(2L, "SQL"), optional = skill(3L, "Optional");
    when(occupations.findByIdInWithGroup(List.of(2L, 1L))).thenReturn(List.of(first, second));
    when(userSkills.findByUserId(7L))
        .thenReturn(List.of(new UserSkill(null, java, "ADVANCED", BigDecimal.ONE)));
    CandidateProfile profile = new CandidateProfile();
    profile.setPreferredLocation(" hcmc ");
    when(profiles.findByUserId(7L)).thenReturn(Optional.of(profile));
    when(mappings.findByOccupationIdInWithSkills(List.of(2L, 1L)))
        .thenReturn(List.of(
            new OccupationSkill(first, optional, new BigDecimal("0.50"), false),
            new OccupationSkill(first, sql, BigDecimal.ONE, true),
            new OccupationSkill(first, java, BigDecimal.ONE, true)));
    MarketDemandIndicator national = indicator(first, "NATIONAL", "100");
    MarketDemandIndicator preferred = indicator(first, "HCMC", "80");
    when(indicators.findLatestSnapshotsByOccupationIds(List.of(2L, 1L)))
        .thenReturn(List.of(national, preferred));

    var result = service.compare(7L, " 2 , 1 ");
    assertThat(result).extracting(r -> r.occupationId()).containsExactly(2L, 1L);
    var empty = result.get(0);
    assertThat(empty.groupName()).isNull();
    assertThat(empty.lmi()).isNull();
    assertThat(empty.salary().entry()).isNull();
    assertThat(empty.salary().mid()).isNull();
    assertThat(empty.salary().currency()).isEqualTo("VND");
    assertThat(empty.scoreBreakdown().demandScore()).isEqualTo(50);
    assertThat(empty.matchedSkills()).isEmpty();
    var scored = result.get(1);
    assertThat(scored.finalScore()).isEqualTo(53);
    assertThat(scored.matchPercentage()).isEqualTo(40);
    assertThat(scored.scoreBreakdown().skillMatchPct()).isEqualTo(scored.matchPercentage());
    assertThat(scored.scoreBreakdown().preferenceMatchPct()).isEqualTo(50);
    assertThat(scored.scoreBreakdown().formula())
        .isEqualTo("0.6 * SkillMatch + 0.3 * DemandScore + 0.1 * PrefMatch");
    assertThat(scored.matchedSkills()).extracting(r -> r.skillId()).containsExactly(1L);
    assertThat(scored.missingEssentialSkills()).extracting(r -> r.skillId()).containsExactly(2L);
    assertThat(scored.missingEssentialSkills().get(0).priority()).isEqualTo("CRITICAL");
    assertThat(scored.missingOptionalSkills().get(0).recommendationNote()).contains("optional", "0.50");
    assertThat(scored.lmi().region()).isEqualTo("HCMC");
    assertThat(scored.lmi().growthRatePct()).isNull();
    assertThat(scored.lmi().openJobPostingsCount()).isNull();
    assertThat(scored.salary().entry()).isEqualByComparingTo("12000000");
    verify(occupations).findByIdInWithGroup(List.of(2L, 1L));
    verify(mappings).findByOccupationIdInWithSkills(List.of(2L, 1L));
    verify(indicators).findLatestSnapshotsByOccupationIds(List.of(2L, 1L));
    verify(userSkills).findByUserId(7L);
    verify(profiles).findByUserId(7L);
    verifyNoMoreInteractions(occupations, mappings, indicators, userSkills, profiles);
  }

  @Test
  void normalizesPreferredProvinceCodeForMarketEvidenceAndHandlesFallbackOrMissingData() {
    Occupation hcmcMatch = occupation(1L);
    Occupation nationalFallback = occupation(2L);
    Occupation noMarketData = occupation(3L);
    List<Long> ids = List.of(1L, 2L, 3L);
    Skill java = skill(1L, "Java");
    CandidateProfile profile = new CandidateProfile();
    profile.setPreferredProvinceCode("79");
    profile.setPreferredLocation("Thành phố Hồ Chí Minh");

    when(occupations.findByIdInWithGroup(ids))
        .thenReturn(List.of(hcmcMatch, nationalFallback, noMarketData));
    when(userSkills.findByUserId(7L))
        .thenReturn(List.of(new UserSkill(null, java, "ADVANCED", BigDecimal.ONE)));
    when(profiles.findByUserId(7L)).thenReturn(Optional.of(profile));
    when(mappings.findByOccupationIdInWithSkills(ids))
        .thenReturn(
            List.of(
                new OccupationSkill(hcmcMatch, java, BigDecimal.ONE, true),
                new OccupationSkill(nationalFallback, java, BigDecimal.ONE, true),
                new OccupationSkill(noMarketData, java, BigDecimal.ONE, true)));
    when(indicators.findLatestSnapshotsByOccupationIds(ids))
        .thenReturn(
            List.of(
                indicator(hcmcMatch, "HCMC", "85"),
                indicator(hcmcMatch, "NATIONAL", "80"),
                indicator(nationalFallback, "NATIONAL", "75")));

    var result = service.compare(7L, "1,2,3");

    assertThat(result).hasSize(3);
    assertThat(result.get(0).lmi()).isNotNull();
    assertThat(result.get(0).lmi().region()).isEqualTo("HCMC");
    assertThat(result.get(0).lmi().marketEvidence().region()).isEqualTo("HCMC");
    assertThat(result.get(0).lmi().marketEvidence().fallbackRegion()).isFalse();

    assertThat(result.get(1).lmi()).isNotNull();
    assertThat(result.get(1).lmi().region()).isEqualTo("NATIONAL");
    assertThat(result.get(1).lmi().marketEvidence().region()).isEqualTo("NATIONAL");
    assertThat(result.get(1).lmi().marketEvidence().fallbackRegion()).isTrue();

    assertThat(result.get(2).lmi()).isNull();
  }

  @Test
  void supportsFourIdsAndLongUpperBound() {
    List<Long> ids = List.of(Long.MAX_VALUE, 2L, 3L, 4L);
    when(occupations.findByIdInWithGroup(ids)).thenReturn(ids.stream().map(this::occupation).toList());
    when(userSkills.findByUserId(7L))
        .thenReturn(List.of(new UserSkill(null, skill(1L, "A"), "ADVANCED", BigDecimal.ONE)));
    when(profiles.findByUserId(7L)).thenReturn(Optional.empty());
    when(mappings.findByOccupationIdInWithSkills(ids)).thenReturn(List.of());
    when(indicators.findLatestSnapshotsByOccupationIds(ids)).thenReturn(List.of());
    assertThat(service.compare(7L, Long.MAX_VALUE + ",2,3,4"))
        .extracting(r -> r.occupationId()).containsExactlyElementsOf(ids);
  }

  @Test
  void refusesMissingPrincipalBeforeDatabaseAccess() {
    assertThatThrownBy(() -> service.compare(null, "1,2"))
        .isInstanceOfSatisfying(ApiException.class,
            ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
    verifyNoInteractions(occupations, mappings, indicators, userSkills, profiles);
  }

  private Occupation occupation(Long id) {
    Occupation o = new Occupation("C" + id, "Occupation " + id, "IT", null);
    o.setId(id);
    return o;
  }

  private Skill skill(Long id, String name) {
    Skill s = new Skill("S" + id, name, Skill.TYPE_TECHNICAL, null);
    s.setId(id);
    return s;
  }

  private MarketDemandIndicator indicator(Occupation occupation, String region, String score) {
    return new MarketDemandIndicator(occupation, region, new BigDecimal(score), LocalDate.of(2026, 11, 1));
  }
}
