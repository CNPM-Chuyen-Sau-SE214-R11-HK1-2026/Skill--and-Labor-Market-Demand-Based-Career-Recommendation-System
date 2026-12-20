package com.cnpm.careerrecommendation.module.profile.service;

import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.PreferredWard;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.profile.dto.PreferredWardDto;
import com.cnpm.careerrecommendation.module.profile.dto.ProfileResponse;
import com.cnpm.careerrecommendation.module.profile.dto.SkillResponse;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Pure mapper between candidate profile JPA entities and profile REST DTOs.
 */
@Component
public class ProfileMapper {

    public ProfileResponse toProfileResponse(CandidateProfile profile, long skillsCount) {
        Long userId = profile.getUser().getId();
        List<PreferredWardDto> wards = profile.getPreferredWards() == null
                ? List.of()
                : profile.getPreferredWards().stream()
                        .sorted(Comparator.comparing(PreferredWard::getWardCode,
                                Comparator.nullsLast(String::compareTo)))
                        .map(ward -> new PreferredWardDto(ward.getWardCode(), ward.getWardName()))
                        .toList();
        List<Long> targetOccupations = profile.getTargetOccupationIds() == null
                ? List.of()
                : profile.getTargetOccupationIds().stream()
                        .filter(Objects::nonNull)
                        .sorted()
                        .toList();
        String currency = Objects.requireNonNullElse(
                trimToNull(profile.getSalaryCurrency()), CandidateProfile.SALARY_CURRENCY_VND);
        String period = Objects.requireNonNullElse(
                trimToNull(profile.getSalaryPeriod()), CandidateProfile.SALARY_PERIOD_MONTH);

        return new ProfileResponse(
                profile.getId(),
                userId,
                profile.getHeadline(),
                profile.getYearsOfExperience(),
                profile.getExpectedSalaryMin(),
                profile.getExpectedSalaryMax(),
                profile.getPreferredLocation(),
                profile.getPreferredWorkMode(),
                profile.getTargetIndustry(),
                skillsCount,
                profile.getUpdatedAt().toInstant(),
                currency,
                period,
                profile.getPreferredProvinceCode(),
                wards,
                targetOccupations,
                profile.getCareerGoal(),
                Objects.requireNonNullElse(profile.getRecommendationPriority(), CandidateProfile.PRIORITY_BALANCED));
    }

    public SkillResponse toSkillResponse(UserSkill userSkill) {
        Skill skill = userSkill.getSkill();
        String categoryName = skill.getCategory() == null ? null : skill.getCategory().getName();
        return new SkillResponse(
                skill.getId(),
                skill.getCode(),
                skill.getName(),
                categoryName,
                userSkill.getProficiencyLevel(),
                userSkill.getYearsOfExperience(),
                userSkill.getVerified());
    }

    public Set<PreferredWard> toPreferredWards(List<PreferredWardDto> requestedWards) {
        if (requestedWards == null || requestedWards.isEmpty()) {
            return new LinkedHashSet<>();
        }
        Map<String, PreferredWard> deduplicated = new LinkedHashMap<>();
        for (PreferredWardDto dto : requestedWards) {
            if (dto == null) {
                continue;
            }
            String code = trimToNull(dto.code());
            String name = trimToNull(dto.name());
            if (code != null && name != null) {
                deduplicated.putIfAbsent(code, new PreferredWard(code, name));
            }
        }
        return new LinkedHashSet<>(deduplicated.values());
    }

    public Set<Long> toTargetOccupationIds(List<Long> requestedIds) {
        if (requestedIds == null || requestedIds.isEmpty()) {
            return new LinkedHashSet<>();
        }
        Set<Long> deduplicated = new LinkedHashSet<>();
        for (Long id : requestedIds) {
            if (id != null) {
                deduplicated.add(id);
            }
        }
        return deduplicated;
    }

    public String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
