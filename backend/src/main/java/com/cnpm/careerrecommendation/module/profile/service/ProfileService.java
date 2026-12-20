package com.cnpm.careerrecommendation.module.profile.service;

import com.cnpm.careerrecommendation.common.entity.Skill;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.repository.SkillRepository;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.PreferredWard;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.location.service.AdministrativeUnitCatalog;
import com.cnpm.careerrecommendation.module.profile.dto.AddSkillRequest;
import com.cnpm.careerrecommendation.module.profile.dto.CreatedSkillResponse;
import com.cnpm.careerrecommendation.module.profile.dto.PreferredWardDto;
import com.cnpm.careerrecommendation.module.profile.dto.ProfileRequest;
import com.cnpm.careerrecommendation.module.profile.dto.ProfileResponse;
import com.cnpm.careerrecommendation.module.profile.dto.SkillResponse;
import com.cnpm.careerrecommendation.module.profile.dto.UpdateSkillRequest;
import com.cnpm.careerrecommendation.repository.CandidateProfileRepository;
import com.cnpm.careerrecommendation.repository.OccupationRepository;
import com.cnpm.careerrecommendation.repository.UserSkillRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ProfileService {

    private static final Set<String> PROFICIENCY_LEVELS = Set.of(
            UserSkill.LEVEL_BEGINNER, UserSkill.LEVEL_INTERMEDIATE,
            UserSkill.LEVEL_ADVANCED, UserSkill.LEVEL_EXPERT);
    private static final Set<String> SALARY_CURRENCIES = Set.of(
            CandidateProfile.SALARY_CURRENCY_VND, CandidateProfile.SALARY_CURRENCY_USD);
    private static final Set<String> SALARY_PERIODS = Set.of(
            CandidateProfile.SALARY_PERIOD_MONTH, CandidateProfile.SALARY_PERIOD_YEAR);
    private static final int MAX_PREFERRED_WARDS = 20;
    private static final int MAX_TARGET_OCCUPATIONS = 10;
    private static final BigDecimal MAX_SKILL_YEARS = new BigDecimal("999.9");
    private static final String USER_SKILL_UNIQUE_CONSTRAINT = "uq_user_skills_user_skill";

    private final CandidateProfileRepository profiles;
    private final UserSkillRepository userSkills;
    private final SkillRepository skills;
    private final OccupationRepository occupations;
    private final ProfileMapper mapper;
    private final AdministrativeUnitCatalog administrativeUnits;
    private final EntityManager entityManager;

    public ProfileService(CandidateProfileRepository profiles, UserSkillRepository userSkills,
                          SkillRepository skills, OccupationRepository occupations,
                          ProfileMapper mapper, AdministrativeUnitCatalog administrativeUnits,
                          EntityManager entityManager) {
        this.profiles = profiles;
        this.userSkills = userSkills;
        this.skills = skills;
        this.occupations = occupations;
        this.mapper = mapper;
        this.administrativeUnits = administrativeUnits;
        this.entityManager = entityManager;
    }

    public ProfileResponse getProfile(Long userId) {
        CandidateProfile profile = profiles.findByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROFILE_NOT_FOUND",
                        "Hồ sơ ứng viên chưa được khởi tạo. Vui lòng cập nhật qua PUT /api/v1/profile."));
        return mapper.toProfileResponse(profile, userSkills.countByUserId(userId));
    }

    @Transactional
    public ProfileResponse upsertProfile(Long userId, ProfileRequest request) {
        BigDecimal min = request.expectedSalaryMin();
        BigDecimal max = request.expectedSalaryMax();
        if (min != null && min.signum() < 0 || max != null && max.signum() < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SALARY_RANGE",
                    "Mức lương kỳ vọng không được âm.");
        }
        if (min != null && max != null && min.compareTo(max) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SALARY_RANGE",
                    "expectedSalaryMin phải nhỏ hơn hoặc bằng expectedSalaryMax.");
        }

        String salaryCurrency = resolveSalaryCurrency(request.salaryCurrency());
        String salaryPeriod = resolveSalaryPeriod(request.salaryPeriod());
        String preferredProvinceCode = mapper.trimToNull(request.preferredProvinceCode());
        String preferredLocation = mapper.trimToNull(request.preferredLocation());
        if (preferredProvinceCode != null) {
            AdministrativeUnitCatalog.ProvinceUnit province = administrativeUnits
                    .findProvince(preferredProvinceCode)
                    .orElseThrow(() -> new ApiException(
                            HttpStatus.BAD_REQUEST,
                            "INVALID_PREFERRED_LOCATION",
                            "Mã tỉnh/thành phố không tồn tại trong danh mục chuẩn."));
            preferredLocation = province.name();
        }
        Set<PreferredWard> preferredWards = resolvePreferredWards(preferredProvinceCode, request.preferredWards());

        Set<Long> targetOccupationIds = mapper.toTargetOccupationIds(request.targetOccupationIds());
        if (targetOccupationIds.size() > MAX_TARGET_OCCUPATIONS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TARGET_OCCUPATION",
                    "Chỉ được chọn tối đa " + MAX_TARGET_OCCUPATIONS + " nghề mục tiêu.");
        }
        validateTargetOccupationsExist(targetOccupationIds);

        User owner = lockOwner(userId);
        CandidateProfile profile = profiles.findByUserId(userId)
                .orElseGet(() -> new CandidateProfile(owner));
        profile.setHeadline(mapper.trimToNull(request.headline()));
        profile.setYearsOfExperience(Objects.requireNonNullElse(request.yearsOfExperience(), BigDecimal.ZERO));
        profile.setExpectedSalaryMin(min);
        profile.setExpectedSalaryMax(max);
        profile.setSalaryCurrency(salaryCurrency);
        profile.setSalaryPeriod(salaryPeriod);
        profile.setPreferredLocation(preferredLocation);
        profile.setPreferredProvinceCode(preferredProvinceCode);
        profile.setPreferredWorkMode(Objects.requireNonNullElse(request.workMode(), CandidateProfile.WORK_MODE_HYBRID));
        profile.setTargetIndustry(mapper.trimToNull(request.targetIndustry()));

        profile.getPreferredWards().clear();
        profile.getPreferredWards().addAll(preferredWards);
        profile.getTargetOccupationIds().clear();
        profile.getTargetOccupationIds().addAll(targetOccupationIds);

        profile.setCareerGoal(mapper.trimToNull(request.careerGoal()));
        profile.setRecommendationPriority(Objects.requireNonNullElse(
                request.recommendationPriority(),
                Objects.requireNonNullElse(profile.getRecommendationPriority(), CandidateProfile.PRIORITY_BALANCED)));

        CandidateProfile saved = profiles.saveAndFlush(profile);
        return mapper.toProfileResponse(saved, userSkills.countByUserId(userId));
    }

    public List<SkillResponse> getSkills(Long userId) {
        return userSkills.findByUserId(userId).stream().map(mapper::toSkillResponse).toList();
    }

    @Transactional
    public CreatedSkillResponse addSkill(Long userId, AddSkillRequest request) {
        validateAddSkill(request);
        User owner = lockOwner(userId);
        Skill skill = skills.findById(request.skillId().longValueExact())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SKILL_NOT_FOUND",
                        "Không tìm thấy kỹ năng trong danh mục."));
        if (userSkills.existsByUserIdAndSkillId(userId, skill.getId())) {
            throw skillAlreadyExists();
        }

        UserSkill saved;
        try {
            saved = userSkills.saveAndFlush(new UserSkill(owner, skill,
                    request.proficiencyLevel(), request.yearsExperience()));
        } catch (DataIntegrityViolationException ex) {
            if (isUserSkillDuplicate(ex)) {
                throw skillAlreadyExists();
            }
            throw ex;
        }
        return new CreatedSkillResponse(skill.getId(), skill.getName(), saved.getProficiencyLevel(),
                saved.getYearsOfExperience(), saved.getCreatedAt().toInstant());
    }

    @Transactional
    public SkillResponse updateSkill(Long userId, Long skillId, UpdateSkillRequest request) {
        validateUpdateSkill(request);
        lockOwner(userId);
        UserSkill skill = findOwnedSkill(userId, skillId);
        if (request.proficiencyLevel() != null) {
            skill.setProficiencyLevel(request.proficiencyLevel());
        }
        if (request.yearsExperience() != null) {
            skill.setYearsOfExperience(request.yearsExperience());
        }
        return mapper.toSkillResponse(skill);
    }

    @Transactional
    public void deleteSkill(Long userId, Long skillId) {
        lockOwner(userId);
        userSkills.delete(findOwnedSkill(userId, skillId));
    }

    private String resolveSalaryCurrency(String rawCurrency) {
        String currency = mapper.trimToNull(rawCurrency);
        if (currency == null) {
            return CandidateProfile.SALARY_CURRENCY_VND;
        }
        if (!SALARY_CURRENCIES.contains(currency)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SALARY_CURRENCY",
                    "Đơn vị tiền tệ phải là VND hoặc USD.");
        }
        return currency;
    }

    private String resolveSalaryPeriod(String rawPeriod) {
        String period = mapper.trimToNull(rawPeriod);
        if (period == null) {
            return CandidateProfile.SALARY_PERIOD_MONTH;
        }
        if (!SALARY_PERIODS.contains(period)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SALARY_PERIOD",
                    "Kỳ lương phải là MONTH hoặc YEAR.");
        }
        return period;
    }

    private Set<PreferredWard> resolvePreferredWards(
            String preferredProvinceCode, List<PreferredWardDto> requestedWards) {
        if (requestedWards == null || requestedWards.isEmpty()) {
            return new LinkedHashSet<>();
        }
        Set<String> wardCodes = new LinkedHashSet<>();
        for (PreferredWardDto dto : requestedWards) {
            if (dto == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PREFERRED_WARDS",
                        "Thông tin phường/xã không hợp lệ.");
            }
            String code = mapper.trimToNull(dto.code());
            if (code == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PREFERRED_WARDS",
                        "Mã phường/xã không được để trống.");
            }
            wardCodes.add(code);
        }
        if (wardCodes.size() > MAX_PREFERRED_WARDS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PREFERRED_WARDS",
                    "Chỉ được chọn tối đa " + MAX_PREFERRED_WARDS + " phường/xã.");
        }
        if (preferredProvinceCode == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PREFERRED_LOCATION",
                    "Vui lòng chọn tỉnh/thành phố trước khi chọn phường/xã.");
        }
        Set<PreferredWard> canonicalWards = new LinkedHashSet<>();
        for (String wardCode : wardCodes) {
            AdministrativeUnitCatalog.WardUnit ward = administrativeUnits.findWard(wardCode)
                    .orElseThrow(() -> new ApiException(
                            HttpStatus.BAD_REQUEST,
                            "INVALID_PREFERRED_WARDS",
                            "Mã phường/xã không tồn tại trong danh mục chuẩn."));
            if (!preferredProvinceCode.equals(ward.provinceCode())) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "INVALID_PREFERRED_WARDS",
                        "Phường/xã đã chọn không thuộc tỉnh/thành phố đã chọn.");
            }
            canonicalWards.add(new PreferredWard(ward.code(), ward.name()));
        }
        return canonicalWards;
    }

    private void validateTargetOccupationsExist(Set<Long> targetOccupationIds) {
        if (targetOccupationIds.isEmpty()) {
            return;
        }
        for (Long id : targetOccupationIds) {
            if (id <= 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TARGET_OCCUPATION",
                        "Mã nghề mục tiêu phải là số nguyên dương.");
            }
        }
        int existingCount = occupations.findAllById(targetOccupationIds).size();
        if (existingCount != targetOccupationIds.size()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TARGET_OCCUPATION",
                    "Một hoặc nhiều nghề mục tiêu không tồn tại trong danh mục.");
        }
    }

    private User lockOwner(Long userId) {
        if (userId == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, null, "Thông tin xác thực không hợp lệ.");
        }
        // Serialize writes for this owner even before a profile or skill row exists.
        User user = entityManager.find(User.class, userId, LockModeType.PESSIMISTIC_WRITE);
        if (user == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, null, "Tài khoản không còn tồn tại.");
        }
        return user;
    }

    private UserSkill findOwnedSkill(Long userId, Long skillId) {
        return userSkills.findByUserIdAndSkillId(userId, skillId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SKILL_NOT_FOUND",
                        "Không tìm thấy kỹ năng cá nhân."));
    }

    private void validateAddSkill(AddSkillRequest request) {
        if (request == null || request.skillId() == null || request.skillId().signum() <= 0) {
            throw invalidSkillRequest("skillId phải là số nguyên dương.");
        }
        try {
            request.skillId().longValueExact();
        } catch (ArithmeticException ex) {
            throw invalidSkillRequest("skillId phải là số nguyên dương hợp lệ.");
        }
        validateProficiency(request.proficiencyLevel(), true);
        validateYears(request.yearsExperience());
    }

    private void validateUpdateSkill(UpdateSkillRequest request) {
        if (request == null) {
            throw invalidSkillRequest("Dữ liệu kỹ năng không hợp lệ.");
        }
        validateProficiency(request.proficiencyLevel(), false);
        validateYears(request.yearsExperience());
    }

    private void validateProficiency(String proficiencyLevel, boolean required) {
        if ((required && proficiencyLevel == null)
                || (proficiencyLevel != null && !PROFICIENCY_LEVELS.contains(proficiencyLevel))) {
            throw invalidSkillRequest("proficiencyLevel không hợp lệ.");
        }
    }

    private void validateYears(BigDecimal years) {
        if (years != null && (years.signum() < 0 || years.compareTo(MAX_SKILL_YEARS) > 0
                || years.stripTrailingZeros().scale() > 1)) {
            throw invalidSkillRequest("yearsExperience phải từ 0 đến 999.9 và có tối đa một chữ số thập phân.");
        }
    }

    private ApiException invalidSkillRequest(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SKILL_REQUEST", message);
    }

    private ApiException skillAlreadyExists() {
        return new ApiException(HttpStatus.CONFLICT, "SKILL_ALREADY_EXISTS",
                "Ứng viên đã khai báo kỹ năng này.");
    }

    private boolean isUserSkillDuplicate(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof ConstraintViolationException violation
                    && USER_SKILL_UNIQUE_CONSTRAINT.equalsIgnoreCase(violation.getConstraintName())) {
                return true;
            }
        }
        return false;
    }
}
