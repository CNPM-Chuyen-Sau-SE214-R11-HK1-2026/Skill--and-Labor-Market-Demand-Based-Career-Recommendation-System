package com.cnpm.careerrecommendation.module.jobs.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.jobs.entity.JobPostingSkill;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class JobRecommendationEngineTest {

    private final JobRecommendationEngine engine = new JobRecommendationEngine();

    private JobPostingEntity job(Long id, String title, Long occId, String industry,
                                 String location, String workMode, String level,
                                 BigDecimal minSalary, BigDecimal maxSalary) {
        CompanyEntity company = new CompanyEntity();
        company.setId(1L);
        company.setName("Acme Tech");
        company.setIndustry(industry);
        company.setModerationStatus("APPROVED");

        Occupation occ = null;
        if (occId != null) {
            occ = new Occupation("SOC-" + occId, "Role " + occId, industry, null);
            occ.setId(occId);
        }

        JobPostingEntity j = new JobPostingEntity();
        j.setId(id);
        j.setCompany(company);
        j.setOccupation(occ);
        j.setTitle(title);
        j.setLocation(location);
        j.setWorkMode(workMode);
        j.setExperienceLevel(level);
        j.setSalaryMin(minSalary);
        j.setSalaryMax(maxSalary);
        j.setJobStatus("OPEN");
        j.setModerationStatus("APPROVED");
        return j;
    }

    private Skill skill(Long id, String code, String name) {
        Skill s = new Skill();
        s.setId(id);
        s.setCode(code);
        s.setName(name);
        return s;
    }

    private UserSkill userSkill(Skill skill, String level) {
        UserSkill us = new UserSkill();
        us.setSkill(skill);
        us.setProficiencyLevel(level);
        return us;
    }

    @Test
    void brandNewDefaultProfileIsNotUsable() {
        CandidateProfile defaultProfile = new CandidateProfile();
        // DB defaults: yearsOfExperience = 0, preferredWorkMode = HYBRID
        assertFalse(engine.hasUsableProfile(List.of(), null, null, Set.of()));
        assertFalse(engine.hasUsableProfile(List.of(), defaultProfile, null, Set.of()));
    }

    @Test
    void bioOnlyAndHeadlineOnlyProfilesDoNotBecomeUsableOrMatchDefaultHybrid() {
        CandidateProfile bioOnly = new CandidateProfile();
        bioOnly.setBio("I am a passionate software engineering student.");
        assertFalse(engine.hasUsableProfile(List.of(), bioOnly, null, Set.of()));

        CandidateProfile headlineOnly = new CandidateProfile();
        headlineOnly.setHeadline("Aspiring Backend Developer");
        assertFalse(engine.hasUsableProfile(List.of(), headlineOnly, null, Set.of()));

        CandidateProfile bioHeadlineGoalHybrid = new CandidateProfile();
        bioHeadlineGoalHybrid.setBio("Looking for opportunities");
        bioHeadlineGoalHybrid.setHeadline("Junior Engineer");
        bioHeadlineGoalHybrid.setCareerGoal("Become a senior Java architect");
        bioHeadlineGoalHybrid.setPreferredWorkMode("HYBRID");
        bioHeadlineGoalHybrid.setYearsOfExperience(BigDecimal.ZERO);
        assertFalse(engine.hasUsableProfile(List.of(), bioHeadlineGoalHybrid, null, Set.of()));

        JobPostingEntity hybridJob = job(1L, "Hybrid Java Dev", 10L, "IT",
                "TP. Hồ Chí Minh", "HYBRID", "MID", new BigDecimal("20000000"), new BigDecimal("35000000"));
        assertTrue(engine.rankJobs(List.of(hybridJob), Map.of(), List.of(),
                bioHeadlineGoalHybrid, null, Set.of(), 10).isEmpty());
    }

    @Test
    void bioPlusMismatchedLocationDoesNotMatchHybridJobViaDefaultWorkMode() {
        CandidateProfile profile = new CandidateProfile();
        profile.setBio("Developer bio");
        profile.setPreferredLocation("Cần Thơ");
        profile.setPreferredWorkMode("HYBRID");

        assertTrue(engine.hasUsableProfile(List.of(), profile, null, Set.of()));

        JobPostingEntity hcmHybridJob = job(1L, "HCM Hybrid Dev", 10L, "IT",
                "TP. Hồ Chí Minh", "HYBRID", "MID", new BigDecimal("20000000"), new BigDecimal("35000000"));
        var ranked = engine.rankJobs(List.of(hcmHybridJob), Map.of(), List.of(),
                profile, null, Set.of(), 10);
        assertTrue(ranked.isEmpty());
    }

    @Test
    void skillsOnlyScoresStrictlyFromSkillsWithZeroFabricatedPreferencePoints() {
        Skill java = skill(1L, "SK-JAVA", "Java");
        Skill spring = skill(2L, "SK-SPRING", "Spring Boot");
        JobPostingEntity backend = job(1L, "Backend Dev", 10L, "IT",
                "TP. Hồ Chí Minh", "HYBRID", "MID", new BigDecimal("20000000"), new BigDecimal("35000000"));
        JobPostingEntity unrelated = job(2L, "Data Scientist", 20L, "Data",
                "Hà Nội", "ONSITE", "SENIOR", new BigDecimal("30000000"), new BigDecimal("50000000"));

        Map<Long, List<JobPostingSkill>> skills = Map.of(
                1L, List.of(new JobPostingSkill(backend, java, true), new JobPostingSkill(backend, spring, true)),
                2L, List.of(new JobPostingSkill(unrelated, skill(3L, "SK-ML", "ML"), true)));

        var ranked = engine.rankJobs(List.of(backend, unrelated), skills,
                List.of(userSkill(java, "ADVANCED")), null, null, Set.of(), 10);

        assertEquals(1, ranked.size());
        assertEquals(1L, ranked.get(0).jobId());
        assertEquals(50.0, ranked.get(0).scoreBreakdown().skillMatchPct());
        assertEquals(0.0, ranked.get(0).scoreBreakdown().occupationAlignPct());
        assertEquals(0.0, ranked.get(0).scoreBreakdown().preferenceMatchPct());
        assertEquals(30.0, ranked.get(0).finalScore());
        assertFalse(ranked.get(0).scoreBreakdown().skillCapApplied());
    }

    @Test
    void zeroSkillMatchesAreCappedAt40AndExplicitSignalsWork() {
        CandidateProfile profile = new CandidateProfile();
        profile.setPreferredWorkMode("REMOTE");
        profile.setPreferredLocation("TP. Hồ Chí Minh");
        profile.setExpectedSalaryMin(new BigDecimal("20000000"));
        profile.setExpectedSalaryMax(new BigDecimal("35000000"));
        profile.setYearsOfExperience(new BigDecimal("3"));

        JobPostingEntity perfectPref = job(1L, "Remote Mid Dev", 10L, "IT",
                "TP. Hồ Chí Minh", "REMOTE", "MID", new BigDecimal("25000000"), new BigDecimal("40000000"));
        // Raw = 0*0.6 + 100*0.2 + 100*0.2 = 40.0
        var ranked = engine.rankJobs(List.of(perfectPref), Map.of(), List.of(),
                profile, 10L, Set.of(), 10);
        assertEquals(1, ranked.size());
        assertEquals(40.0, ranked.get(0).finalScore());
        assertEquals(100.0, ranked.get(0).scoreBreakdown().occupationAlignPct());
        assertEquals(100.0, ranked.get(0).scoreBreakdown().preferenceMatchPct());
        assertFalse(ranked.get(0).contributingCriteria().isEmpty());
    }

    @Test
    void savedOccupationOnlyProducesAlignedSuggestionWithoutSkillFabrication() {
        JobPostingEntity target = job(1L, "DevOps", 55L, "Cloud",
                "Đà Nẵng", "REMOTE", "SENIOR", null, null);
        var ranked = engine.rankJobs(List.of(target), Map.of(), List.of(),
                null, null, Set.of(55L), 10);
        assertEquals(1, ranked.size());
        assertEquals(20.0, ranked.get(0).finalScore());
        assertEquals(100.0, ranked.get(0).scoreBreakdown().occupationAlignPct());
        assertTrue(ranked.get(0).contributingCriteria().stream()
                .anyMatch(c -> c.contains("nghề bạn đã lưu")));
    }

    @Test
    void targetOccupationOutranksIndustryAndFullMatchCombinesAllComponents() {
        Skill java = skill(1L, "SK-JAVA", "Java");
        CandidateProfile profile = new CandidateProfile();
        profile.setTargetIndustry("IT");
        profile.setPreferredLocation("Hà Nội");
        profile.setPreferredWorkMode("ONSITE");
        profile.setExpectedSalaryMin(new BigDecimal("18000000"));
        profile.setYearsOfExperience(new BigDecimal("2.5"));

        JobPostingEntity targetJob = job(1L, "Target Backend", 10L, "IT",
                "Hà Nội", "ONSITE", "MID", new BigDecimal("20000000"), new BigDecimal("35000000"));
        JobPostingEntity industryJob = job(2L, "Other IT Role", 20L, "IT",
                "Hà Nội", "ONSITE", "MID", new BigDecimal("20000000"), new BigDecimal("35000000"));

        Map<Long, List<JobPostingSkill>> skills = Map.of(
                1L, List.of(new JobPostingSkill(targetJob, java, true)),
                2L, List.of(new JobPostingSkill(industryJob, java, true)));

        var ranked = engine.rankJobs(List.of(industryJob, targetJob), skills,
                List.of(userSkill(java, "EXPERT")), profile, 10L, Set.of(), 10);

        assertEquals(2, ranked.size());
        assertEquals(1L, ranked.get(0).jobId());
        assertEquals(100.0, ranked.get(0).finalScore());
        assertFalse(ranked.get(0).scoreBreakdown().skillCapApplied());
        assertEquals(2L, ranked.get(1).jobId());
        assertEquals(94.0, ranked.get(1).finalScore()); // 60 + 14 + 20
        assertFalse(ranked.get(1).scoreBreakdown().skillCapApplied());
    }

    @Test
    void rc01PreferenceDenominatorUsesCandidateDeclaredCriteriaAndSeparatesMissingFromMismatch() {
        CandidateProfile fourPrefs = new CandidateProfile();
        fourPrefs.setPreferredLocation("Hà Nội");
        fourPrefs.setPreferredWorkMode("ONSITE");
        fourPrefs.setExpectedSalaryMin(new BigDecimal("20000000"));
        fourPrefs.setYearsOfExperience(new BigDecimal("3.0")); // MID

        // Job A: matches 3/4 declared criteria, mismatches 1 (experience INTERN vs 3 yrs MID -> diff=3, 0 pts) -> 75.0
        JobPostingEntity jobA = job(1L, "Complete 3/4 Match", 10L, "IT",
                "Hà Nội", "ONSITE", "INTERN", new BigDecimal("22000000"), new BigDecimal("35000000"));
        // Job B: matches 1/4 declared criteria, missing 3 fields (workMode/salary/level null) -> 25.0 (NOT 100.0!)
        JobPostingEntity jobB = job(2L, "Sparse 1/4 Match", 10L, "IT",
                "Hà Nội", null, null, null, null);

        var ranked = engine.rankJobs(List.of(jobB, jobA), Map.of(), List.of(), fourPrefs, null, Set.of(), 10);
        assertEquals(2, ranked.size());
        assertEquals(1L, ranked.get(0).jobId());
        assertEquals(75.0, ranked.get(0).scoreBreakdown().preferenceMatchPct());
        assertEquals(15.0, ranked.get(0).finalScore()); // 0.2 * 75
        assertTrue(ranked.get(0).scoreBreakdown().skillCapApplied());
        assertTrue(ranked.get(0).unmatchedOrMissingNotes().stream().anyMatch(n -> n.contains("cách xa")));

        assertEquals(2L, ranked.get(1).jobId());
        assertEquals(25.0, ranked.get(1).scoreBreakdown().preferenceMatchPct());
        assertEquals(5.0, ranked.get(1).finalScore()); // 0.2 * 25
        assertTrue(ranked.get(1).scoreBreakdown().skillCapApplied());
        assertTrue(ranked.get(1).unmatchedOrMissingNotes().stream().anyMatch(n -> n.contains("chưa ghi rõ hình thức làm việc")));
        assertTrue(ranked.get(1).unmatchedOrMissingNotes().stream().anyMatch(n -> n.contains("không công khai mức lương")));
        assertTrue(ranked.get(1).unmatchedOrMissingNotes().stream().anyMatch(n -> n.contains("chưa ghi rõ cấp bậc kinh nghiệm")));

        // Single declared preference matched -> 100.0
        CandidateProfile onePref = new CandidateProfile();
        onePref.setPreferredLocation("Hà Nội");
        var singleRes = engine.rankJobs(List.of(jobB), Map.of(), List.of(), onePref, null, Set.of(), 10);
        assertEquals(1, singleRes.size());
        assertEquals(100.0, singleRes.get(0).scoreBreakdown().preferenceMatchPct());
        assertTrue(singleRes.get(0).scoreBreakdown().skillCapApplied());

        // Zero declared preferences (defaults HYBRID and 0 yrs) -> 0.0 preference match even when matched via skill
        Skill java = skill(1L, "SK-JAVA", "Java");
        CandidateProfile noExplicitPrefs = new CandidateProfile();
        noExplicitPrefs.setPreferredWorkMode("HYBRID");
        noExplicitPrefs.setYearsOfExperience(BigDecimal.ZERO);
        var zeroPrefRes = engine.rankJobs(
                List.of(jobA), Map.of(1L, List.of(new JobPostingSkill(jobA, java, true))),
                List.of(userSkill(java, "EXPERT")), noExplicitPrefs, null, Set.of(), 10);
        assertEquals(1, zeroPrefRes.size());
        assertEquals(0.0, zeroPrefRes.get(0).scoreBreakdown().preferenceMatchPct());
        assertEquals(60.0, zeroPrefRes.get(0).finalScore());
        assertFalse(zeroPrefRes.get(0).scoreBreakdown().skillCapApplied());
    }

    @Test
    void rc02SalaryBoundariesAndNearMatchBandAreExact() {
        // Exact lower near-match boundary: jobMax = 0.8 * userMin (16M vs 20M) -> 50.0
        JobPostingEntity atLowerBoundary = job(1L, "At 80% Min", 10L, "IT",
                "TP. Hồ Chí Minh", "HYBRID", "MID", new BigDecimal("10000000"), new BigDecimal("16000000"));
        // Just outside lower near-match boundary: jobMax = 0.79 * userMin (15.8M vs 20M) -> 0.0 (excluded)
        JobPostingEntity belowLowerBoundary = job(2L, "Below 80% Min", 10L, "IT",
                "TP. Hồ Chí Minh", "HYBRID", "MID", new BigDecimal("10000000"), new BigDecimal("15800000"));
        // Exact upper near-match boundary: jobMin = 1.2 * userMax (36M vs 30M) -> 50.0
        JobPostingEntity atUpperBoundary = job(3L, "At 120% Max", 10L, "IT",
                "TP. Hồ Chí Minh", "HYBRID", "MID", new BigDecimal("36000000"), new BigDecimal("45000000"));
        // Just outside upper near-match boundary: jobMin = 1.21 * userMax (36.3M vs 30M) -> 0.0 (excluded)
        JobPostingEntity aboveUpperBoundary = job(4L, "Above 120% Max", 10L, "IT",
                "TP. Hồ Chí Minh", "HYBRID", "MID", new BigDecimal("36300000"), new BigDecimal("45000000"));

        CandidateProfile min20 = new CandidateProfile();
        min20.setExpectedSalaryMin(new BigDecimal("20000000"));
        var lowerRes = engine.rankJobs(List.of(atLowerBoundary, belowLowerBoundary), Map.of(), List.of(),
                min20, null, Set.of(), 10);
        assertEquals(1, lowerRes.size());
        assertEquals(1L, lowerRes.get(0).jobId());
        assertEquals(50.0, lowerRes.get(0).scoreBreakdown().preferenceMatchPct());
        assertTrue(lowerRes.get(0).scoreBreakdown().skillCapApplied());

        CandidateProfile max30 = new CandidateProfile();
        max30.setExpectedSalaryMax(new BigDecimal("30000000"));
        var upperRes = engine.rankJobs(List.of(atUpperBoundary, aboveUpperBoundary), Map.of(), List.of(),
                max30, null, Set.of(), 10);
        assertEquals(1, upperRes.size());
        assertEquals(3L, upperRes.get(0).jobId());
        assertEquals(50.0, upperRes.get(0).scoreBreakdown().preferenceMatchPct());
    }

    @Test
    void rc03SkillCapAppliedMatchesZeroMatchedSkillsRule() {
        JobPostingEntity target = job(1L, "DevOps Role", 55L, "Cloud",
                "Đà Nẵng", "REMOTE", "SENIOR", new BigDecimal("25000000"), new BigDecimal("40000000"));
        CandidateProfile profile = new CandidateProfile();
        profile.setPreferredLocation("Đà Nẵng");
        profile.setPreferredWorkMode("REMOTE");

        var noSkillRes = engine.rankJobs(List.of(target), Map.of(), List.of(),
                profile, 55L, Set.of(), 10);
        assertEquals(1, noSkillRes.size());
        assertEquals(40.0, noSkillRes.get(0).finalScore());
        assertTrue(noSkillRes.get(0).scoreBreakdown().skillCapApplied());
        assertTrue(noSkillRes.get(0).unmatchedOrMissingNotes().stream().anyMatch(n -> n.contains("40/100")));

        // Zero positive evidence must still be excluded
        CandidateProfile mismatch = new CandidateProfile();
        mismatch.setPreferredLocation("Cần Thơ");
        assertTrue(engine.rankJobs(List.of(target), Map.of(), List.of(),
                mismatch, null, Set.of(), 10).isEmpty());
    }

    @Test
    void openEndedSalaryRangesMatchConsistentlyAndStayTransparent() {
        JobPostingEntity minOnly = job(1L, "From 15M", 10L, "IT",
                "TP. Hồ Chí Minh", "HYBRID", "MID", new BigDecimal("15000000"), null);
        JobPostingEntity maxOnly = job(2L, "Up to 30M", 10L, "IT",
                "TP. Hồ Chí Minh", "HYBRID", "MID", null, new BigDecimal("30000000"));
        JobPostingEntity fullRange = job(3L, "15M to 30M", 10L, "IT",
                "TP. Hồ Chí Minh", "HYBRID", "MID", new BigDecimal("15000000"), new BigDecimal("30000000"));
        JobPostingEntity undisclosed = job(4L, "Negotiable", 10L, "IT",
                "TP. Hồ Chí Minh", "HYBRID", "MID", null, null);

        CandidateProfile min20 = new CandidateProfile();
        min20.setExpectedSalaryMin(new BigDecimal("20000000"));
        var resMin20 = engine.rankJobs(List.of(minOnly, undisclosed), Map.of(), List.of(), min20, null, Set.of(), 10);
        assertEquals(1, resMin20.size());
        assertEquals(1L, resMin20.get(0).jobId());
        assertEquals(100.0, resMin20.get(0).scoreBreakdown().preferenceMatchPct());
        assertTrue(resMin20.get(0).contributingCriteria().stream().anyMatch(c -> c.contains("mức tối thiểu")));

        CandidateProfile max10 = new CandidateProfile();
        max10.setExpectedSalaryMax(new BigDecimal("10000000"));
        assertTrue(engine.rankJobs(List.of(minOnly), Map.of(), List.of(), max10, null, Set.of(), 10).isEmpty());

        CandidateProfile max25 = new CandidateProfile();
        max25.setExpectedSalaryMax(new BigDecimal("25000000"));
        var resMax25 = engine.rankJobs(List.of(maxOnly, undisclosed), Map.of(), List.of(), max25, null, Set.of(), 10);
        assertEquals(1, resMax25.size());
        assertEquals(2L, resMax25.get(0).jobId());
        assertEquals(100.0, resMax25.get(0).scoreBreakdown().preferenceMatchPct());
        assertTrue(resMax25.get(0).contributingCriteria().stream().anyMatch(c -> c.contains("mức tối đa")));

        CandidateProfile min35 = new CandidateProfile();
        min35.setExpectedSalaryMin(new BigDecimal("35000000"));
        // 30M is ~85.7% of 35M (within ±20%), expect 50% near-match
        var resNear = engine.rankJobs(List.of(maxOnly), Map.of(), List.of(), min35, null, Set.of(), 10);
        assertEquals(1, resNear.size());
        assertEquals(50.0, resNear.get(0).scoreBreakdown().preferenceMatchPct());

        CandidateProfile range20to25 = new CandidateProfile();
        range20to25.setExpectedSalaryMin(new BigDecimal("20000000"));
        range20to25.setExpectedSalaryMax(new BigDecimal("25000000"));
        var resFull = engine.rankJobs(List.of(fullRange), Map.of(), List.of(), range20to25, null, Set.of(), 10);
        assertEquals(1, resFull.size());
        assertEquals(100.0, resFull.get(0).scoreBreakdown().preferenceMatchPct());
    }
}
