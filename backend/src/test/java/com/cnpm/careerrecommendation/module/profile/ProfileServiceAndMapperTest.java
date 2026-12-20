package com.cnpm.careerrecommendation.module.profile;

import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.repository.SkillRepository;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.entity.PreferredWard;
import com.cnpm.careerrecommendation.module.location.service.AdministrativeUnitCatalog;
import com.cnpm.careerrecommendation.module.profile.dto.PreferredWardDto;
import com.cnpm.careerrecommendation.module.profile.dto.ProfileRequest;
import com.cnpm.careerrecommendation.module.profile.dto.ProfileResponse;
import com.cnpm.careerrecommendation.module.profile.service.ProfileMapper;
import com.cnpm.careerrecommendation.module.profile.service.ProfileService;
import com.cnpm.careerrecommendation.repository.CandidateProfileRepository;
import com.cnpm.careerrecommendation.repository.OccupationRepository;
import com.cnpm.careerrecommendation.repository.UserSkillRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProfileServiceAndMapperTest {

    private static final long USER_ID = 42L;

    @Mock CandidateProfileRepository profiles;
    @Mock UserSkillRepository userSkills;
    @Mock SkillRepository skills;
    @Mock OccupationRepository occupations;
    @Mock EntityManager entityManager;

    private ProfileMapper mapper;
    private AdministrativeUnitCatalog catalog;
    private ProfileService service;
    private User owner;

    @BeforeEach
    void setUp() {
        mapper = new ProfileMapper();
        catalog = new AdministrativeUnitCatalog(new ObjectMapper());
        service = new ProfileService(profiles, userSkills, skills, occupations, mapper, catalog, entityManager);
        owner = new User();
        owner.setId(USER_ID);
    }

    @Test
    @DisplayName("getProfile returns mapped response including preferences and defaults")
    void getProfileMapsPreferencesAndSortedCollections() {
        CandidateProfile profile = new CandidateProfile(owner);
        profile.setId(7L);
        profile.setHeadline("Backend Engineer");
        profile.setYearsOfExperience(new BigDecimal("3.0"));
        profile.setExpectedSalaryMin(new BigDecimal("1500"));
        profile.setExpectedSalaryMax(new BigDecimal("2500"));
        profile.setSalaryCurrency("USD");
        profile.setSalaryPeriod("MONTH");
        profile.setPreferredLocation("Thành phố Hồ Chí Minh");
        profile.setPreferredProvinceCode("79");
        profile.setPreferredWards(new LinkedHashSet<>(List.of(
                new PreferredWard("27001", "Phường Bến Nghé"),
                new PreferredWard("26734", "Phường Tân Định")
        )));
        profile.setTargetIndustry("Công nghệ Thông tin");
        profile.setTargetOccupationIds(new LinkedHashSet<>(List.of(5L, 2L)));
        profile.setUpdatedAt(OffsetDateTime.parse("2026-12-20T10:00:00Z"));

        when(profiles.findByUserId(USER_ID)).thenReturn(Optional.of(profile));
        when(userSkills.countByUserId(USER_ID)).thenReturn(4L);

        ProfileResponse response = service.getProfile(USER_ID);

        assertThat(response.id()).isEqualTo(7L);
        assertThat(response.userId()).isEqualTo(USER_ID);
        assertThat(response.salaryCurrency()).isEqualTo("USD");
        assertThat(response.salaryPeriod()).isEqualTo("MONTH");
        assertThat(response.preferredProvinceCode()).isEqualTo("79");
        assertThat(response.preferredLocation()).isEqualTo("Thành phố Hồ Chí Minh");
        assertThat(response.preferredWards())
                .containsExactly(
                        new PreferredWardDto("26734", "Phường Tân Định"),
                        new PreferredWardDto("27001", "Phường Bến Nghé"));
        assertThat(response.targetOccupationIds()).containsExactly(2L, 5L);
        assertThat(response.skillsCount()).isEqualTo(4L);
    }

    @Test
    @DisplayName("getProfile throws 404 PROFILE_NOT_FOUND when absent")
    void getProfileMissingThrowsNotFound() {
        when(profiles.findByUserId(USER_ID)).thenReturn(Optional.empty());
        assertApiException(() -> service.getProfile(USER_ID), HttpStatus.NOT_FOUND, "PROFILE_NOT_FOUND");
    }

    @Test
    @DisplayName("upsertProfile trims text, deduplicates wards and occupations, and persists new fields")
    void upsertProfilePersistsAndDeduplicatesPreferences() {
        when(entityManager.find(User.class, USER_ID, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);
        when(profiles.findByUserId(USER_ID)).thenReturn(Optional.empty());
        Occupation occ1 = new Occupation("SOC-1", "Backend", "IT", null);
        occ1.setId(1L);
        Occupation occ2 = new Occupation("SOC-2", "DevOps", "IT", null);
        occ2.setId(2L);
        when(occupations.findAllById(Set.of(1L, 2L))).thenReturn(List.of(occ1, occ2));
        when(profiles.saveAndFlush(any(CandidateProfile.class))).thenAnswer(inv -> {
            CandidateProfile saved = inv.getArgument(0);
            saved.setId(99L);
            saved.setUpdatedAt(OffsetDateTime.parse("2026-12-20T12:00:00Z"));
            return saved;
        });
        when(userSkills.countByUserId(USER_ID)).thenReturn(2L);

        ProfileRequest request = new ProfileRequest(
                "  Senior Java  ",
                new BigDecimal("6"),
                new BigDecimal("2000"),
                new BigDecimal("3000"),
                "USD",
                "MONTH",
                "  Thành phố Hà Nội  ",
                " 01 ",
                List.of(
                        new PreferredWardDto(" 00004 ", " Phường Ba Đình "),
                        new PreferredWardDto("00004", "Phường Ba Đình (dup)")
                ),
                "REMOTE",
                "  Công nghệ Thông tin  ",
                List.of(2L, 1L, 2L)
        );

        ProfileResponse response = service.upsertProfile(USER_ID, request);

        assertThat(response.headline()).isEqualTo("Senior Java");
        assertThat(response.salaryCurrency()).isEqualTo("USD");
        assertThat(response.salaryPeriod()).isEqualTo("MONTH");
        assertThat(response.preferredLocation()).isEqualTo("Thành phố Hà Nội");
        assertThat(response.preferredProvinceCode()).isEqualTo("01");
        assertThat(response.preferredWards())
                .containsExactly(new PreferredWardDto("00004", "Phường Ba Đình"));
        assertThat(response.targetOccupationIds()).containsExactly(1L, 2L);
    }

    @Test
    @DisplayName("upsertProfile applies VND/MONTH defaults when new preference fields are omitted")
    void upsertProfileDefaultsNewFieldsWhenNull() {
        when(entityManager.find(User.class, USER_ID, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);
        when(profiles.findByUserId(USER_ID)).thenReturn(Optional.empty());
        when(profiles.saveAndFlush(any(CandidateProfile.class))).thenAnswer(inv -> {
            CandidateProfile saved = inv.getArgument(0);
            saved.setId(100L);
            saved.setUpdatedAt(OffsetDateTime.parse("2026-12-20T12:00:00Z"));
            return saved;
        });

        ProfileRequest legacyRequest = new ProfileRequest(
                "Developer", null, null, null, null, null, "HCM", null, null, null, "IT", null);

        ProfileResponse response = service.upsertProfile(USER_ID, legacyRequest);

        assertThat(response.salaryCurrency()).isEqualTo("VND");
        assertThat(response.salaryPeriod()).isEqualTo("MONTH");
        assertThat(response.preferredProvinceCode()).isNull();
        assertThat(response.preferredWards()).isEmpty();
        assertThat(response.targetOccupationIds()).isEmpty();
        assertThat(response.workMode()).isEqualTo("HYBRID");
        assertThat(response.yearsOfExperience()).isEqualByComparingTo("0");
    }

    @Test
    @DisplayName("upsertProfile rejects invalid salary range, currency, period, orphaned wards, and missing occupations")
    void upsertProfileValidatesBusinessRules() {
        ProfileRequest reversedSalary = new ProfileRequest(
                null, null, new BigDecimal("500"), new BigDecimal("100"),
                "VND", "MONTH", null, null, null, "HYBRID", null, null);
        assertApiException(() -> service.upsertProfile(USER_ID, reversedSalary), HttpStatus.BAD_REQUEST, "INVALID_SALARY_RANGE");

        ProfileRequest badCurrency = new ProfileRequest(
                null, null, null, null, "EUR", "MONTH", null, null, null, "HYBRID", null, null);
        assertApiException(() -> service.upsertProfile(USER_ID, badCurrency),
                HttpStatus.BAD_REQUEST, "INVALID_SALARY_CURRENCY");

        ProfileRequest badPeriod = new ProfileRequest(
                null, null, null, null, "VND", "WEEK", null, null, null, "HYBRID", null, null);
        assertApiException(() -> service.upsertProfile(USER_ID, badPeriod),
                HttpStatus.BAD_REQUEST, "INVALID_SALARY_PERIOD");

        ProfileRequest wardsWithoutProvince = new ProfileRequest(
                null, null, null, null, "VND", "MONTH", null, null,
                List.of(new PreferredWardDto("00004", "Phường Ba Đình")), "HYBRID", null, null);
        assertApiException(() -> service.upsertProfile(USER_ID, wardsWithoutProvince),
                HttpStatus.BAD_REQUEST, "INVALID_PREFERRED_LOCATION");

        List<PreferredWardDto> tooManyWards = new ArrayList<>();
        for (int i = 1; i <= 21; i++) {
            tooManyWards.add(new PreferredWardDto("W" + i, "Ward " + i));
        }
        ProfileRequest overWardLimit = new ProfileRequest(
                null, null, null, null, "VND", "MONTH", "Hà Nội", "01",
                tooManyWards, "HYBRID", null, null);
        assertApiException(() -> service.upsertProfile(USER_ID, overWardLimit),
                HttpStatus.BAD_REQUEST, "INVALID_PREFERRED_WARDS");

        List<Long> tooManyOccupations = List.of(1L, 2L, 3L, 4L, 5L, 6L, 7L, 8L, 9L, 10L, 11L);
        ProfileRequest overOccLimit = new ProfileRequest(
                null, null, null, null, "VND", "MONTH", null, null,
                null, "HYBRID", null, tooManyOccupations);
        assertApiException(() -> service.upsertProfile(USER_ID, overOccLimit),
                HttpStatus.BAD_REQUEST, "INVALID_TARGET_OCCUPATION");

        ProfileRequest nonPositiveOcc = new ProfileRequest(
                null, null, null, null, "VND", "MONTH", null, null,
                null, "HYBRID", null, List.of(0L));
        assertApiException(() -> service.upsertProfile(USER_ID, nonPositiveOcc),
                HttpStatus.BAD_REQUEST, "INVALID_TARGET_OCCUPATION");

        when(occupations.findAllById(Set.of(1L, 999L))).thenReturn(List.of(new Occupation("C1", "One", "IT", null)));
        ProfileRequest missingOcc = new ProfileRequest(
                null, null, null, null, "VND", "MONTH", null, null,
                null, "HYBRID", null, List.of(1L, 999L));
        assertApiException(() -> service.upsertProfile(USER_ID, missingOcc),
                HttpStatus.BAD_REQUEST, "INVALID_TARGET_OCCUPATION");

        verify(profiles, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("upsertProfile rejects invalid province, invalid ward, and cross-province ward codes")
    void upsertProfileRejectsInvalidAdministrativeUnits() {
        ProfileRequest invalidProvince = new ProfileRequest(
                null, null, null, null, "VND", "MONTH", "Tỉnh giả", "99",
                null, "HYBRID", null, null);
        assertApiException(() -> service.upsertProfile(USER_ID, invalidProvince),
                HttpStatus.BAD_REQUEST, "INVALID_PREFERRED_LOCATION");

        ProfileRequest invalidWard = new ProfileRequest(
                null, null, null, null, "VND", "MONTH", "Thành phố Hà Nội", "01",
                List.of(new PreferredWardDto("99999", "Phường giả")), "HYBRID", null, null);
        assertApiException(() -> service.upsertProfile(USER_ID, invalidWard),
                HttpStatus.BAD_REQUEST, "INVALID_PREFERRED_WARDS");

        // Ward 00004 (Phường Ba Đình) belongs to Hanoi (01), not HCMC (79)
        ProfileRequest crossProvinceWard = new ProfileRequest(
                null, null, null, null, "VND", "MONTH", "Thành phố Hồ Chí Minh", "79",
                List.of(new PreferredWardDto("00004", "Phường Ba Đình")), "HYBRID", null, null);
        assertApiException(() -> service.upsertProfile(USER_ID, crossProvinceWard),
                HttpStatus.BAD_REQUEST, "INVALID_PREFERRED_WARDS");

        verify(profiles, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("upsertProfile overwrites client-provided province and ward names with canonical catalog names")
    void upsertProfileOverwritesClientNamesWithCanonicalCatalogNames() {
        when(entityManager.find(User.class, USER_ID, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);
        when(profiles.findByUserId(USER_ID)).thenReturn(Optional.empty());
        when(profiles.saveAndFlush(any(CandidateProfile.class))).thenAnswer(inv -> {
            CandidateProfile saved = inv.getArgument(0);
            saved.setId(101L);
            saved.setUpdatedAt(OffsetDateTime.parse("2026-12-20T12:00:00Z"));
            return saved;
        });
        when(userSkills.countByUserId(USER_ID)).thenReturn(0L);

        ProfileRequest spoofedNames = new ProfileRequest(
                "Engineer",
                new BigDecimal("2"),
                null,
                null,
                "VND",
                "MONTH",
                "Tên tỉnh giả mạo do client gửi",
                "79",
                List.of(
                        new PreferredWardDto("26737", "Tên phường giả 1"),
                        new PreferredWardDto("26743", "Tên phường giả 2")
                ),
                "HYBRID",
                null,
                null);

        ProfileResponse response = service.upsertProfile(USER_ID, spoofedNames);

        assertThat(response.preferredProvinceCode()).isEqualTo("79");
        assertThat(response.preferredLocation()).isEqualTo("Thành phố Hồ Chí Minh");
        assertThat(response.preferredWards()).containsExactly(
                new PreferredWardDto("26737", "Phường Tân Định"),
                new PreferredWardDto("26743", "Phường Bến Thành"));
    }

    @Test
    @DisplayName("upsertProfile keeps free-text preferredLocation when preferredProvinceCode is absent")
    void upsertProfilePreservesFreeTextPreferredLocationWithoutProvinceCode() {
        when(entityManager.find(User.class, USER_ID, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);
        when(profiles.findByUserId(USER_ID)).thenReturn(Optional.empty());
        when(profiles.saveAndFlush(any(CandidateProfile.class))).thenAnswer(inv -> {
            CandidateProfile saved = inv.getArgument(0);
            saved.setId(102L);
            saved.setUpdatedAt(OffsetDateTime.parse("2026-12-20T12:00:00Z"));
            return saved;
        });
        when(userSkills.countByUserId(USER_ID)).thenReturn(0L);

        ProfileRequest legacyFreeText = new ProfileRequest(
                "Engineer", null, null, null, null, null,
                "  Khu công nghệ cao Hòa Lạc  ", null, null, "REMOTE", null, null);

        ProfileResponse response = service.upsertProfile(USER_ID, legacyFreeText);

        assertThat(response.preferredProvinceCode()).isNull();
        assertThat(response.preferredLocation()).isEqualTo("Khu công nghệ cao Hòa Lạc");
        assertThat(response.preferredWards()).isEmpty();
    }

    @Test
    @DisplayName("ProfileMapper handles null collections and null currency/period defaults gracefully")
    void mapperHandlesNullDefaults() {
        CandidateProfile legacy = new CandidateProfile(owner);
        legacy.setId(5L);
        legacy.setSalaryCurrency(null);
        legacy.setSalaryPeriod(null);
        legacy.setPreferredWards(null);
        legacy.setTargetOccupationIds(null);
        legacy.setUpdatedAt(OffsetDateTime.parse("2026-12-20T00:00:00Z"));

        ProfileResponse response = mapper.toProfileResponse(legacy, 0L);

        assertThat(response.salaryCurrency()).isEqualTo("VND");
        assertThat(response.salaryPeriod()).isEqualTo("MONTH");
        assertThat(response.preferredWards()).isEmpty();
        assertThat(response.targetOccupationIds()).isEmpty();
        assertThat(mapper.trimToNull("   ")).isNull();
        assertThat(mapper.trimToNull("  abc ")).isEqualTo("abc");
    }

    private void assertApiException(Runnable action, HttpStatus status, String errorCode) {
        assertThatThrownBy(action::run)
                .isInstanceOfSatisfying(ApiException.class, exception -> {
                    assertThat(exception.getStatus()).isEqualTo(status);
                    assertThat(exception.getErrorCode()).isEqualTo(errorCode);
                });
    }
}
