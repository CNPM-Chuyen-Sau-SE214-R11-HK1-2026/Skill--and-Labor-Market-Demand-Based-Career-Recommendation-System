package com.cnpm.careerrecommendation.module.jobs.service;

import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.jobs.dto.JobRecommendationBreakdownDto;
import com.cnpm.careerrecommendation.module.jobs.dto.JobRecommendationResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.JobSkillDto;
import com.cnpm.careerrecommendation.module.jobs.entity.JobPostingSkill;
import com.cnpm.careerrecommendation.module.recommendation.service.RecommendationEngine;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Evidence-only job recommendation engine (UC-23, BR-UC23-01..03).
 *
 * Guarantees:
 * - Zero neutral 50 points for missing candidate/job information.
 * - DB default work mode (HYBRID) and default yearsOfExperience (0) are never treated as explicit preferences,
 *   even when unrelated fields such as bio, headline, or careerGoal are populated.
 * - Free-text careerGoal and prior recommendation logs are intentionally excluded.
 * - Jobs with zero positive evidence are excluded (allowing NO_MATCH when active jobs exist).
 * - Jobs with zero matched skills are capped at 40.0 points.
 */
@Component
public class JobRecommendationEngine {

    public static final String FORMULA = "0.6 * SkillMatch + 0.2 * OccupationAlign + 0.2 * PreferenceMatch";
    public static final double ZERO_SKILL_CAP = 40.0;

    private static final double SKILL_WEIGHT = 0.60;
    private static final double OCCUPATION_WEIGHT = 0.20;
    private static final double PREFERENCE_WEIGHT = 0.20;

    private static final List<String> LEVEL_ORDER =
            List.of("INTERN", "FRESHER", "JUNIOR", "MID", "SENIOR", "LEAD");

    public boolean hasUsableProfile(
            List<UserSkill> userSkills,
            CandidateProfile profile,
            Long targetOccupationId,
            Set<Long> savedOccupationIds) {
        if (userSkills != null && !userSkills.isEmpty()) {
            return true;
        }
        if (targetOccupationId != null) {
            return true;
        }
        if (savedOccupationIds != null && !savedOccupationIds.isEmpty()) {
            return true;
        }
        if (profile == null) {
            return false;
        }
        return isNonBlank(profile.getTargetIndustry())
                || isNonBlank(profile.getPreferredLocation())
                || profile.getExpectedSalaryMin() != null
                || profile.getExpectedSalaryMax() != null
                || isPositiveYears(profile.getYearsOfExperience())
                || isExplicitNonDefaultWorkMode(profile.getPreferredWorkMode());
    }

    public List<JobRecommendationResponse> rankJobs(
            List<JobPostingEntity> eligibleJobs,
            Map<Long, List<JobPostingSkill>> skillsByJobId,
            List<UserSkill> userSkills,
            CandidateProfile profile,
            Long targetOccupationId,
            Set<Long> savedOccupationIds,
            int limit) {
        Map<Long, UserSkill> userSkillMap = (userSkills == null ? List.<UserSkill>of() : userSkills).stream()
                .collect(Collectors.toMap(
                        us -> us.getSkill().getId(),
                        Function.identity(),
                        (first, second) -> first));
        Set<Long> safeSavedOccupations = savedOccupationIds == null ? Set.of() : savedOccupationIds;

        List<ScoredJob> scored = new ArrayList<>();
        for (JobPostingEntity job : eligibleJobs) {
            List<JobPostingSkill> jobSkills = skillsByJobId.getOrDefault(job.getId(), List.of());
            ScoredJob candidate = scoreSingleJob(job, jobSkills, userSkillMap, profile, targetOccupationId, safeSavedOccupations);
            if (candidate != null) {
                scored.add(candidate);
            }
        }

        scored.sort(Comparator.comparingDouble(ScoredJob::finalScore).reversed()
                .thenComparing(Comparator.comparingDouble(ScoredJob::skillMatchPct).reversed())
                .thenComparing(Comparator.comparingDouble(ScoredJob::occupationAlignPct).reversed())
                .thenComparing(ScoredJob::createdAt, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(ScoredJob::jobId));

        List<JobRecommendationResponse> result = new ArrayList<>();
        int count = Math.min(limit, scored.size());
        for (int i = 0; i < count; i++) {
            ScoredJob s = scored.get(i);
            JobPostingEntity job = s.job();
            CompanyEntity c = job.getCompany();
            Occupation o = job.getOccupation();
            result.add(new JobRecommendationResponse(
                    i + 1,
                    job.getId(),
                    job.getTitle(),
                    c.getId(),
                    c.getName(),
                    c.getIndustry(),
                    o == null ? null : o.getId(),
                    o == null ? null : o.getTitle(),
                    job.getLocation(),
                    job.getWorkMode(),
                    job.getExperienceLevel(),
                    job.getSalaryMin(),
                    job.getSalaryMax(),
                    job.getApplicationDeadline(),
                    job.isDemo(),
                    s.createdAt(),
                    s.finalScore(),
                    new JobRecommendationBreakdownDto(
                            s.skillMatchPct(),
                            s.occupationAlignPct(),
                            s.preferenceMatchPct(),
                            FORMULA,
                            s.skillCapApplied()),
                    s.matchedSkills(),
                    s.missingSkills(),
                    s.contributingCriteria(),
                    s.notes()));
        }
        return result;
    }

    private ScoredJob scoreSingleJob(
            JobPostingEntity job,
            List<JobPostingSkill> jobSkills,
            Map<Long, UserSkill> userSkillMap,
            CandidateProfile profile,
            Long targetOccupationId,
            Set<Long> savedOccupationIds) {
        List<String> contributing = new ArrayList<>();
        List<String> notes = new ArrayList<>();

        // 1. Skill match (0..100; 0 evidence if user has no skills or job has no mapped skills)
        List<JobSkillDto> matchedSkills = new ArrayList<>();
        List<JobSkillDto> missingSkills = new ArrayList<>();
        double skillMatchPct = 0.0;

        if (jobSkills.isEmpty()) {
            notes.add("Tin tuyển dụng chưa khai báo danh sách kỹ năng chuẩn hóa.");
        } else if (userSkillMap.isEmpty()) {
            for (JobPostingSkill jps : jobSkills) {
                missingSkills.add(toSkillDto(jps));
            }
            notes.add("Bạn chưa khai báo kỹ năng cá nhân để đối sánh kỹ năng.");
        } else {
            double totalWeight = 0.0;
            double matchedWeight = 0.0;
            for (JobPostingSkill jps : jobSkills) {
                double w = jps.isRequired() ? 1.0 : 0.5;
                totalWeight += w;
                UserSkill userSkill = userSkillMap.get(jps.getSkill().getId());
                if (userSkill != null) {
                    matchedWeight += w * RecommendationEngine.proficiency(userSkill.getProficiencyLevel());
                    matchedSkills.add(toSkillDto(jps));
                } else {
                    missingSkills.add(toSkillDto(jps));
                }
            }
            if (totalWeight > 0) {
                skillMatchPct = clamp(matchedWeight / totalWeight * 100.0);
            }
            if (!matchedSkills.isEmpty()) {
                contributing.add("Khớp " + matchedSkills.size() + "/" + jobSkills.size() + " kỹ năng chuẩn hóa");
            } else {
                notes.add("Chưa khớp kỹ năng nào trong danh sách kỹ năng của tin này.");
            }
        }

        // 2. Occupation / Industry alignment (priority: targetOccupationId -> savedOccupations -> targetIndustry)
        double occupationAlignPct = 0.0;
        Long jobOccId = job.getOccupation() == null ? null : job.getOccupation().getId();
        String targetIndustry = profile == null ? null : clean(profile.getTargetIndustry());

        if (targetOccupationId != null && targetOccupationId.equals(jobOccId)) {
            occupationAlignPct = 100.0;
            contributing.add("Đúng nghề mục tiêu bạn đã chọn");
        } else if (jobOccId != null && savedOccupationIds.contains(jobOccId)) {
            occupationAlignPct = 100.0;
            contributing.add("Thuộc nghề bạn đã lưu quan tâm");
        } else if (targetIndustry != null && matchesIndustry(job, targetIndustry)) {
            occupationAlignPct = 70.0;
            contributing.add("Đúng ngành mục tiêu: " + targetIndustry);
        } else if (targetOccupationId == null && savedOccupationIds.isEmpty() && targetIndustry == null) {
            notes.add("Chưa có nghề mục tiêu, nghề đã lưu hoặc ngành mục tiêu để đối sánh.");
        } else {
            notes.add("Chưa khớp nghề mục tiêu, nghề đã lưu hoặc ngành mục tiêu.");
        }

        // 3. Explicit preference matching (zero fabrication; never treat DB default HYBRID or 0 yrs as explicit).
        // Denominator (prefDeclared) counts valid explicit preferences declared by the candidate, NOT only fields
        // present on a given posting, so postings missing attributes never outscore complete postings (RC-01).
        double prefSum = 0.0;
        int prefDeclared = 0;
        boolean anyPreferencePositive = false;

        if (profile != null) {
            // Location
            String preferredLocation = clean(profile.getPreferredLocation());
            if (preferredLocation != null) {
                prefDeclared++;
                String jobLocation = clean(job.getLocation());
                if (jobLocation != null) {
                    if (containsIgnoreCase(jobLocation, preferredLocation)
                            || containsIgnoreCase(preferredLocation, jobLocation)) {
                        prefSum += 100.0;
                        anyPreferencePositive = true;
                        contributing.add("Đúng khu vực ưu tiên: " + jobLocation);
                    } else {
                        notes.add("Địa điểm tin tuyển dụng (" + jobLocation + ") khác khu vực ưu tiên.");
                    }
                } else {
                    notes.add("Tin tuyển dụng chưa ghi rõ địa điểm (không cộng điểm khu vực).");
                }
            }

            // Explicit non-default work mode ONLY (REMOTE or ONSITE; DB default HYBRID is ignored)
            if (isExplicitNonDefaultWorkMode(profile.getPreferredWorkMode())) {
                prefDeclared++;
                String preferredMode = profile.getPreferredWorkMode().trim().toUpperCase(Locale.ROOT);
                String jobMode = clean(job.getWorkMode());
                if (jobMode != null) {
                    if (preferredMode.equalsIgnoreCase(jobMode)) {
                        prefSum += 100.0;
                        anyPreferencePositive = true;
                        contributing.add("Đúng hình thức làm việc " + preferredMode);
                    } else {
                        notes.add("Hình thức làm việc (" + jobMode + ") khác mong muốn (" + preferredMode + ").");
                    }
                } else {
                    notes.add("Tin tuyển dụng chưa ghi rõ hình thức làm việc (không cộng điểm hình thức làm việc).");
                }
            }

            // Salary range overlap (open-ended for one-sided ranges; 100 = overlapping intervals, not offer guarantee)
            BigDecimal userMin = profile.getExpectedSalaryMin();
            BigDecimal userMax = profile.getExpectedSalaryMax();
            if (userMin != null || userMax != null) {
                prefDeclared++;
                BigDecimal jobMin = job.getSalaryMin();
                BigDecimal jobMax = job.getSalaryMax();
                if (jobMin != null || jobMax != null) {
                    double salaryScore = evaluateSalary(userMin, userMax, jobMin, jobMax);
                    prefSum += salaryScore;
                    if (salaryScore >= 100.0) {
                        anyPreferencePositive = true;
                        if (jobMin != null && jobMax == null) {
                            contributing.add("Khoảng lương có giao nhau với kỳ vọng (tin chỉ công bố mức tối thiểu, chưa xác nhận mức thực tế)");
                        } else if (jobMin == null && jobMax != null) {
                            contributing.add("Khoảng lương có giao nhau với kỳ vọng (tin chỉ công bố mức tối đa, chưa xác nhận mức thực tế)");
                        } else {
                            contributing.add("Khoảng lương công bố giao với kỳ vọng (không cam kết mức lương thực tế)");
                        }
                    } else if (salaryScore > 0) {
                        anyPreferencePositive = true;
                        contributing.add("Khoảng lương gần kỳ vọng (±20%)");
                    } else {
                        notes.add("Mức lương ngoài khoảng kỳ vọng.");
                    }
                } else {
                    notes.add("Tin tuyển dụng không công khai mức lương (không cộng điểm lương).");
                }
            }

            // Explicit yearsOfExperience > 0 vs job experience level band
            if (isPositiveYears(profile.getYearsOfExperience())) {
                prefDeclared++;
                String jobLevel = clean(job.getExperienceLevel());
                if (jobLevel != null) {
                    double expScore = evaluateExperience(profile.getYearsOfExperience().doubleValue(), jobLevel);
                    prefSum += expScore;
                    if (expScore > 0) {
                        anyPreferencePositive = true;
                        contributing.add(expScore >= 100.0
                                ? "Phù hợp cấp bậc kinh nghiệm (" + jobLevel + ")"
                                : "Gần cấp bậc kinh nghiệm (" + jobLevel + ")");
                    } else {
                        notes.add("Cấp bậc kinh nghiệm (" + jobLevel + ") cách xa số năm kinh nghiệm khai báo.");
                    }
                } else {
                    notes.add("Tin tuyển dụng chưa ghi rõ cấp bậc kinh nghiệm (không cộng điểm kinh nghiệm).");
                }
            }
        }

        double preferenceMatchPct = prefDeclared == 0 ? 0.0 : clamp(prefSum / prefDeclared);

        // Positive-evidence exclusion (prevents empty matches from fabricating recommendations)
        boolean hasPositiveEvidence = !matchedSkills.isEmpty() || occupationAlignPct > 0.0 || anyPreferencePositive;
        if (!hasPositiveEvidence) {
            return null;
        }

        double rawScore = SKILL_WEIGHT * skillMatchPct
                + OCCUPATION_WEIGHT * occupationAlignPct
                + PREFERENCE_WEIGHT * preferenceMatchPct;
        // Per BR-UC23-02, the 40.0 ceiling is actively in effect whenever a recommendation has zero matched skills.
        boolean skillCapApplied = matchedSkills.isEmpty();
        double finalScore = clamp(rawScore);
        if (skillCapApplied) {
            finalScore = Math.min(finalScore, ZERO_SKILL_CAP);
            notes.add("Điểm tổng hợp được giới hạn tối đa 40/100 vì chưa có kỹ năng chuẩn hóa khớp với tin này.");
        }

        Instant createdAt = job.getCreatedAt() == null ? null : job.getCreatedAt().toInstant();
        return new ScoredJob(
                job,
                job.getId(),
                createdAt,
                round1(finalScore),
                round1(skillMatchPct),
                round1(occupationAlignPct),
                round1(preferenceMatchPct),
                skillCapApplied,
                matchedSkills,
                missingSkills,
                contributing,
                notes);
    }

    private boolean matchesIndustry(JobPostingEntity job, String targetIndustry) {
        CompanyEntity company = job.getCompany();
        Occupation occupation = job.getOccupation();
        return (company != null && company.getIndustry() != null
                && targetIndustry.equalsIgnoreCase(company.getIndustry().trim()))
                || (occupation != null && occupation.getIndustry() != null
                && targetIndustry.equalsIgnoreCase(occupation.getIndustry().trim()));
    }

    /**
     * Evaluates salary compatibility between candidate expectations and a posting's published range.
     *
     * <p>A score of {@code 100.0} indicates overlapping intervals — NOT a guaranteed actual offer.
     * Missing posting bounds are treated as open-ended ({@code -inf} / {@code +inf}) without inventing
     * concrete values, so callers must distinguish full-range, min-only, max-only, and undisclosed postings
     * in {@code contributingCriteria}/{@code unmatchedOrMissingNotes}. Postings that are strictly outside
     * the candidate range receive {@code 50.0} when within ±20% near-match band and {@code 0.0} otherwise.
     */
    private double evaluateSalary(BigDecimal userMin, BigDecimal userMax, BigDecimal jobMin, BigDecimal jobMax) {
        // Treat unspecified job bounds as open-ended (-inf / +inf) so one-sided ranges
        // ("Từ 15 triệu", "Đến 30 triệu") match consistently with search filtering.
        boolean lowerOk = userMax == null || jobMin == null || jobMin.compareTo(userMax) <= 0;
        boolean upperOk = userMin == null || jobMax == null || jobMax.compareTo(userMin) >= 0;
        if (lowerOk && upperOk) {
            return 100.0;
        }
        boolean nearBand = (!upperOk && jobMax.compareTo(userMin.multiply(new BigDecimal("0.8"))) >= 0)
                || (!lowerOk && jobMin.compareTo(userMax.multiply(new BigDecimal("1.2"))) <= 0);
        return nearBand ? 50.0 : 0.0;
    }

    private double evaluateExperience(double years, String jobLevel) {
        String level = jobLevel.toUpperCase(Locale.ROOT);
        int targetIdx = LEVEL_ORDER.indexOf(level);
        if (targetIdx < 0) {
            return 0.0;
        }
        int userIdx = years < 0.5 ? 0
                : years < 1.0 ? 1
                : years < 2.0 ? 2
                : years < 5.0 ? 3
                : years < 7.0 ? 4
                : 5;
        int diff = Math.abs(userIdx - targetIdx);
        if (diff == 0) {
            return 100.0;
        }
        if (diff == 1) {
            return 50.0;
        }
        return 0.0;
    }

    private boolean isExplicitNonDefaultWorkMode(String mode) {
        String cleaned = clean(mode);
        if (cleaned == null) {
            return false;
        }
        String upper = cleaned.toUpperCase(Locale.ROOT);
        // DB default HYBRID is intentionally NOT treated as an explicit preference signal.
        return "REMOTE".equals(upper) || "ONSITE".equals(upper);
    }

    private boolean isPositiveYears(BigDecimal years) {
        return years != null && years.compareTo(BigDecimal.ZERO) > 0;
    }

    private boolean isNonBlank(String value) {
        return value != null && !value.isBlank();
    }

    private String clean(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private boolean containsIgnoreCase(String haystack, String needle) {
        return haystack.toLowerCase(Locale.ROOT).contains(needle.toLowerCase(Locale.ROOT));
    }

    private JobSkillDto toSkillDto(JobPostingSkill jps) {
        return new JobSkillDto(
                jps.getSkill().getId(),
                jps.getSkill().getCode(),
                jps.getSkill().getName(),
                jps.isRequired());
    }

    private static double clamp(double value) {
        return Math.max(0.0, Math.min(100.0, value));
    }

    private static double round1(double value) {
        return BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP).doubleValue();
    }

    private record ScoredJob(
            JobPostingEntity job,
            Long jobId,
            Instant createdAt,
            double finalScore,
            double skillMatchPct,
            double occupationAlignPct,
            double preferenceMatchPct,
            boolean skillCapApplied,
            List<JobSkillDto> matchedSkills,
            List<JobSkillDto> missingSkills,
            List<String> contributingCriteria,
            List<String> notes) {
    }
}
