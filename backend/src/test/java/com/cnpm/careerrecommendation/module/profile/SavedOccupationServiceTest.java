package com.cnpm.careerrecommendation.module.profile;

import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.entity.OccupationGroup;
import com.cnpm.careerrecommendation.module.lmi.service.MarketDemandSelectionPolicy;
import com.cnpm.careerrecommendation.module.profile.entity.SavedOccupation;
import com.cnpm.careerrecommendation.module.profile.repository.SavedOccupationRepository;
import com.cnpm.careerrecommendation.module.profile.service.SavedOccupationService;
import com.cnpm.careerrecommendation.repository.CandidateProfileRepository;
import com.cnpm.careerrecommendation.repository.MarketDemandIndicatorRepository;
import com.cnpm.careerrecommendation.repository.OccupationRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SavedOccupationServiceTest {
    @Mock SavedOccupationRepository saved;
    @Mock OccupationRepository occupations;
    @Mock EntityManager entityManager;
    @Mock MarketDemandIndicatorRepository indicators;
    @Mock CandidateProfileRepository profiles;
    SavedOccupationService service;
    User owner;
    Occupation occupation;

    @BeforeEach
    void setUp() {
        service = new SavedOccupationService(
                saved, occupations, entityManager, indicators, profiles,
                new MarketDemandSelectionPolicy(false));
        owner = new User();
        owner.setId(10L);
        occupation = new Occupation("JAVA", "Java developer", "IT", null);
        occupation.setId(20L);
    }

    @Test
    void listsOnlyOwnedSummaries() {
        when(saved.findAllOwned(10L)).thenReturn(List.of(new SavedOccupation(owner, occupation)));
        assertThat(service.list(10L)).singleElement().satisfies(dto -> {
            assertThat(dto.occupationId()).isEqualTo(20L);
            assertThat(dto.occupationCode()).isEqualTo("JAVA");
            assertThat(dto.occupationTitle()).isEqualTo("Java developer");
            assertThat(dto.industry()).isEqualTo("IT");
            assertThat(dto.groupName()).isNull();
            assertThat(dto.demandRegion()).isNull();
        });
        verifyNoInteractions(occupations, entityManager);
    }

    @Test
    void loadsDemandForAllSavedOccupationsInOneQuery() {
        Occupation other = new Occupation("UX", "UX designer", "IT", null);
        other.setId(21L);
        when(saved.findAllOwned(10L)).thenReturn(
                List.of(new SavedOccupation(owner, occupation), new SavedOccupation(owner, other)));
        MarketDemandIndicator latest = mock(MarketDemandIndicator.class);
        when(latest.getOccupation()).thenReturn(occupation);
        when(latest.getRegion()).thenReturn("NATIONAL");
        when(latest.getDemandScore()).thenReturn(new BigDecimal("72.50"));
        when(indicators.findLatestSnapshotsByOccupationIds(List.of(20L, 21L))).thenReturn(List.of(latest));

        assertThat(service.list(10L)).satisfiesExactly(
                item -> {
                    assertThat(item.demandScore()).isEqualByComparingTo("72.50");
                    assertThat(item.demandRegion()).isEqualTo("NATIONAL");
                },
                item -> {
                    assertThat(item.demandScore()).isNull();
                    assertThat(item.demandRegion()).isNull();
                });
        verify(indicators).findLatestSnapshotsByOccupationIds(List.of(20L, 21L));
        verifyNoMoreInteractions(indicators);
    }

    @Test
    void selectsDemandByPreferredLocationAndReturnsGroupNameWhileKeepingIndustry() {
        OccupationGroup group = new OccupationGroup("SWE", "Kỹ thuật & Phát triển Phần mềm", null);
        Occupation grouped = new Occupation("SOC-15-1252", "Kỹ sư Phần mềm", "Công nghệ Thông tin", group);
        grouped.setId(30L);

        CandidateProfile profile = new CandidateProfile();
        profile.setPreferredLocation(" hcmc ");
        when(profiles.findByUserId(10L)).thenReturn(Optional.of(profile));
        when(saved.findAllOwned(10L)).thenReturn(List.of(new SavedOccupation(owner, grouped)));

        MarketDemandIndicator hanoi = new MarketDemandIndicator(
                grouped, "HANOI", new BigDecimal("79.00"), LocalDate.of(2026, 11, 2));
        MarketDemandIndicator national = new MarketDemandIndicator(
                grouped, "NATIONAL", new BigDecimal("80.00"), LocalDate.of(2026, 11, 1));
        MarketDemandIndicator hcmc = new MarketDemandIndicator(
                grouped, "HCMC", new BigDecimal("82.50"), LocalDate.of(2026, 11, 1));
        when(indicators.findLatestSnapshotsByOccupationIds(List.of(30L)))
                .thenReturn(List.of(hanoi, national, hcmc));

        assertThat(service.list(10L)).singleElement().satisfies(dto -> {
            assertThat(dto.industry()).isEqualTo("Công nghệ Thông tin");
            assertThat(dto.groupName()).isEqualTo("Kỹ thuật & Phát triển Phần mềm");
            assertThat(dto.demandScore()).isEqualByComparingTo("82.50");
            assertThat(dto.demandRegion()).isEqualTo("HCMC");
        });
    }

    @Test
    void fallsBackToNationalAndReturnsNullWhenPreferredLocationAndNationalAreMissing() {
        CandidateProfile profile = new CandidateProfile();
        profile.setPreferredLocation("DANANG");
        when(profiles.findByUserId(10L)).thenReturn(Optional.of(profile));

        Occupation other = new Occupation("UX", "UX designer", "IT", null);
        other.setId(21L);
        when(saved.findAllOwned(10L)).thenReturn(
                List.of(new SavedOccupation(owner, occupation), new SavedOccupation(owner, other)));

        MarketDemandIndicator occHanoi = new MarketDemandIndicator(
                occupation, "HANOI", new BigDecimal("79.00"), LocalDate.of(2026, 11, 2));
        MarketDemandIndicator occNational = new MarketDemandIndicator(
                occupation, "NATIONAL", new BigDecimal("81.50"), LocalDate.of(2026, 11, 1));
        MarketDemandIndicator otherHanoi = new MarketDemandIndicator(
                other, "HANOI", new BigDecimal("68.00"), LocalDate.of(2026, 11, 2));
        when(indicators.findLatestSnapshotsByOccupationIds(List.of(20L, 21L)))
                .thenReturn(List.of(occHanoi, occNational, otherHanoi));

        assertThat(service.list(10L)).satisfiesExactly(
                first -> {
                    assertThat(first.demandScore()).isEqualByComparingTo("81.50");
                    assertThat(first.demandRegion()).isEqualTo("NATIONAL");
                },
                second -> {
                    assertThat(second.demandScore()).isNull();
                    assertThat(second.demandRegion()).isNull();
                });
    }

    @Test
    void followsSharedSelectionPolicyForFreshSampledDemandAndNationalFallback() {
        CandidateProfile profile = new CandidateProfile();
        profile.setPreferredLocation("HCMC");
        when(profiles.findByUserId(10L)).thenReturn(Optional.of(profile));
        when(saved.findAllOwned(10L)).thenReturn(List.of(new SavedOccupation(owner, occupation)));

        LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        MarketDemandIndicator freshSample = new MarketDemandIndicator(
                occupation, "TECHJOBS_HCMC", new BigDecimal("86.00"), today);
        ReflectionTestUtils.setField(freshSample, "sourceObservationId", 42L);
        MarketDemandIndicator national = new MarketDemandIndicator(
                occupation, "NATIONAL", new BigDecimal("78.00"), LocalDate.of(2026, 11, 1));
        when(indicators.findLatestSnapshotsByOccupationIds(List.of(20L)))
                .thenReturn(List.of(freshSample, national));

        SavedOccupationService sampleEnabledService = new SavedOccupationService(
                saved, occupations, entityManager, indicators, profiles,
                new MarketDemandSelectionPolicy(true));
        assertThat(sampleEnabledService.list(10L)).singleElement().satisfies(dto -> {
            assertThat(dto.demandScore()).isEqualByComparingTo("86.00");
            assertThat(dto.demandRegion()).isEqualTo("TECHJOBS_HCMC");
        });

        assertThat(service.list(10L)).singleElement().satisfies(dto -> {
            assertThat(dto.demandScore()).isEqualByComparingTo("78.00");
            assertThat(dto.demandRegion()).isEqualTo("NATIONAL");
        });
    }

    @Test
    void ignoresStaleSampleEvenWhenSelectionPolicyEnablesSampledDemand() {
        CandidateProfile profile = new CandidateProfile();
        profile.setPreferredLocation("HCMC");
        when(profiles.findByUserId(10L)).thenReturn(Optional.of(profile));
        when(saved.findAllOwned(10L)).thenReturn(List.of(new SavedOccupation(owner, occupation)));

        LocalDate staleDate = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).minusDays(3);
        MarketDemandIndicator staleSample = new MarketDemandIndicator(
                occupation, "TECHJOBS_HCMC", new BigDecimal("86.00"), staleDate);
        ReflectionTestUtils.setField(staleSample, "sourceObservationId", 42L);
        when(indicators.findLatestSnapshotsByOccupationIds(List.of(20L)))
                .thenReturn(List.of(staleSample));

        SavedOccupationService sampleEnabledService = new SavedOccupationService(
                saved, occupations, entityManager, indicators, profiles,
                new MarketDemandSelectionPolicy(true));
        assertThat(sampleEnabledService.list(10L)).singleElement().satisfies(dto -> {
            assertThat(dto.demandScore()).isNull();
            assertThat(dto.demandRegion()).isNull();
        });
    }

    @Test
    void savesNewOccupation() {
        lock();
        when(occupations.findById(20L)).thenReturn(Optional.of(occupation));
        when(saved.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
        assertThat(service.save(10L, 20L).occupationId()).isEqualTo(20L);
        verify(saved).saveAndFlush(any(SavedOccupation.class));
    }

    @Test
    void repeatedSaveReturnsExistingWithoutWriting() {
        lock();
        when(saved.findOwned(10L, 20L)).thenReturn(Optional.of(new SavedOccupation(owner, occupation)));
        assertThat(service.save(10L, 20L).occupationId()).isEqualTo(20L);
        verify(saved, never()).saveAndFlush(any());
        verifyNoInteractions(occupations);
    }

    @Test
    void missingOccupationDoesNotWrite() {
        lock();
        assertError(() -> service.save(10L, 20L), HttpStatus.NOT_FOUND, "OCCUPATION_NOT_FOUND");
        verify(saved, never()).saveAndFlush(any());
    }

    @Test
    void deletesOnlyOwnerScopedRecord() {
        lock();
        SavedOccupation item = new SavedOccupation(owner, occupation);
        when(saved.findOwned(10L, 20L)).thenReturn(Optional.of(item));
        service.delete(10L, 20L);
        verify(saved).delete(item);
    }

    @Test
    void missingOrOtherOwnersSaveIsNotDeleted() {
        lock();
        assertError(() -> service.delete(10L, 20L), HttpStatus.NOT_FOUND, "SAVED_OCCUPATION_NOT_FOUND");
        verify(saved, never()).delete(any());
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(longs = {0, -1})
    void rejectsInvalidOccupationBeforeDatabase(Long id) {
        assertError(() -> service.save(10L, id), HttpStatus.BAD_REQUEST, "INVALID_SAVED_OCCUPATION_REQUEST");
        assertError(() -> service.delete(10L, id), HttpStatus.BAD_REQUEST, "INVALID_SAVED_OCCUPATION_REQUEST");
        verifyNoInteractions(saved, occupations, entityManager);
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(longs = {0, -1})
    void rejectsMissingIdentityBeforeDatabase(Long id) {
        assertError(() -> service.list(id), HttpStatus.UNAUTHORIZED, "UNAUTHORIZED");
        assertError(() -> service.save(id, 20L), HttpStatus.UNAUTHORIZED, "UNAUTHORIZED");
        assertError(() -> service.delete(id, 20L), HttpStatus.UNAUTHORIZED, "UNAUTHORIZED");
        verifyNoInteractions(saved, occupations, entityManager);
    }

    @Test
    void deletedAccountIsUnauthorizedWithoutWriting() {
        assertError(() -> service.save(10L, 20L), HttpStatus.UNAUTHORIZED, "UNAUTHORIZED");
        verifyNoInteractions(saved, occupations);
    }

    private void lock() {
        when(entityManager.find(User.class, 10L, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);
    }

    private void assertError(Runnable operation, HttpStatus status, String code) {
        assertThatThrownBy(operation::run).isInstanceOfSatisfying(ApiException.class, error -> {
            assertThat(error.getStatus()).isEqualTo(status);
            assertThat(error.getErrorCode()).isEqualTo(code);
        });
    }
}
