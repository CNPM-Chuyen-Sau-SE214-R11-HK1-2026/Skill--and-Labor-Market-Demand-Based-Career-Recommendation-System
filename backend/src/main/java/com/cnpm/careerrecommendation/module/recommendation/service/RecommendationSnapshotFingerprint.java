package com.cnpm.careerrecommendation.module.recommendation.service;

import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;

/**
 * Computes a deterministic SHA-256 fingerprint over normalized recommendation inputs and outputs
 * (alphabetically sorted object keys and stably sorted arrays) so history deduplication detects
 * changes in skill proficiency/experience, profile preferences, priority, scores, or LMI indicators.
 */
final class RecommendationSnapshotFingerprint {

    private static final HexFormat HEX = HexFormat.of();

    private final ObjectMapper canonicalMapper;

    RecommendationSnapshotFingerprint(ObjectMapper baseMapper) {
        this.canonicalMapper = baseMapper.copy()
                .configure(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS, true);
    }

    String compute(
            int limit,
            List<UserSkill> userSkills,
            CandidateProfile profile,
            List<RecommendationEngine.Ranked> ranked) {
        String canonicalJson = buildCanonicalJson(limit, userSkills, profile, ranked);
        return sha256Hex(canonicalJson);
    }

    String buildCanonicalJson(
            int limit,
            List<UserSkill> userSkills,
            CandidateProfile profile,
            List<RecommendationEngine.Ranked> ranked) {
        Map<String, Object> root = new TreeMap<>();
        root.put("input", buildInputSection(limit, userSkills, profile));
        root.put("results", buildResultsSection(ranked));
        try {
            return canonicalMapper.writeValueAsString(root);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Không thể tuần tự hóa dấu vân tay lịch sử gợi ý.", ex);
        }
    }

    private Map<String, Object> buildInputSection(
            int limit, List<UserSkill> userSkills, CandidateProfile profile) {
        Map<String, Object> input = new TreeMap<>();
        input.put("limit", limit);
        input.put("profile", buildProfileSection(profile));
        input.put("skills", buildSkillsSection(userSkills));
        return input;
    }

    private List<Map<String, Object>> buildSkillsSection(List<UserSkill> userSkills) {
        if (userSkills == null || userSkills.isEmpty()) {
            return List.of();
        }
        List<UserSkill> sorted = new ArrayList<>(userSkills);
        sorted.sort(
                Comparator.comparing(
                                (UserSkill s) -> s.getSkill() == null ? null : s.getSkill().getId(),
                                Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(
                                UserSkill::getProficiencyLevel,
                                Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(
                                s -> normalizeBigDecimal(s.getYearsOfExperience()),
                                Comparator.nullsLast(Comparator.naturalOrder())));

        List<Map<String, Object>> result = new ArrayList<>(sorted.size());
        for (UserSkill us : sorted) {
            Map<String, Object> entry = new TreeMap<>();
            entry.put("proficiencyLevel", us.getProficiencyLevel());
            entry.put("skillId", us.getSkill() == null ? null : us.getSkill().getId());
            entry.put("yearsOfExperience", normalizeBigDecimal(us.getYearsOfExperience()));
            result.add(entry);
        }
        return result;
    }

    private Map<String, Object> buildProfileSection(CandidateProfile profile) {
        if (profile == null) {
            return null;
        }
        Map<String, Object> profileMap = new TreeMap<>();
        profileMap.put("expectedSalaryMax", normalizeBigDecimal(profile.getExpectedSalaryMax()));
        profileMap.put("expectedSalaryMin", normalizeBigDecimal(profile.getExpectedSalaryMin()));
        profileMap.put("preferredLocation", profile.getPreferredLocation());
        profileMap.put("preferredProvinceCode", profile.getPreferredProvinceCode());
        profileMap.put("preferredWorkMode", profile.getPreferredWorkMode());
        profileMap.put("recommendationPriority", profile.getRecommendationPriority());
        profileMap.put("salaryCurrency", profile.getSalaryCurrency());
        profileMap.put("salaryPeriod", profile.getSalaryPeriod());
        profileMap.put("targetIndustry", profile.getTargetIndustry());
        Set<Long> targetOccupations = profile.getTargetOccupationIds();
        List<Long> sortedTargets =
                targetOccupations == null
                        ? List.of()
                        : targetOccupations.stream().filter(Objects::nonNull).sorted().toList();
        profileMap.put("targetOccupationIds", sortedTargets);
        profileMap.put("yearsOfExperience", normalizeBigDecimal(profile.getYearsOfExperience()));
        return profileMap;
    }

    private List<Map<String, Object>> buildResultsSection(List<RecommendationEngine.Ranked> ranked) {
        if (ranked == null || ranked.isEmpty()) {
            return List.of();
        }
        List<Map<String, Object>> results = new ArrayList<>(ranked.size());
        for (int i = 0; i < ranked.size(); i++) {
            RecommendationEngine.Ranked item = ranked.get(i);
            RecommendationEngine.Score score = item.score();
            Map<String, Object> entry = new TreeMap<>();
            entry.put("demandScore", normalizeDouble(score.demandScore()));
            entry.put("finalScore", normalizeDouble(score.finalScore()));
            entry.put("lmiIndicator", buildLmiIdentity(score.indicator()));
            entry.put("occupationId", item.occupation().getId());
            entry.put("preferenceMatchPct", normalizeDouble(score.preferenceMatchPct()));
            entry.put("rank", i + 1);
            entry.put("skillMatchPct", normalizeDouble(score.skillMatchPct()));
            results.add(entry);
        }
        return results;
    }

    private Map<String, Object> buildLmiIdentity(MarketDemandIndicator indicator) {
        if (indicator == null) {
            return null;
        }
        Map<String, Object> lmi = new TreeMap<>();
        lmi.put("id", indicator.getId());
        lmi.put("region", indicator.getRegion());
        lmi.put(
                "snapshotDate",
                indicator.getSnapshotDate() == null ? null : indicator.getSnapshotDate().toString());
        return lmi;
    }

    private static String normalizeBigDecimal(BigDecimal value) {
        if (value == null) {
            return null;
        }
        if (value.compareTo(BigDecimal.ZERO) == 0) {
            return "0";
        }
        return value.stripTrailingZeros().toPlainString();
    }

    private static String normalizeDouble(double value) {
        if (!Double.isFinite(value)) {
            return String.valueOf(value);
        }
        double clean = value == 0.0 ? 0.0 : value;
        return normalizeBigDecimal(BigDecimal.valueOf(clean));
    }

    private static String sha256Hex(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HEX.formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("Thuật toán SHA-256 không khả dụng.", ex);
        }
    }
}
