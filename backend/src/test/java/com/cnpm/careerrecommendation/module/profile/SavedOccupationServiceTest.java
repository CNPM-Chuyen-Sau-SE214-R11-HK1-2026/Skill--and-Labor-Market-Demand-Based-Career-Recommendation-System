package com.cnpm.careerrecommendation.module.profile;

import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.entity.Occupation;
import com.cnpm.careerrecommendation.module.profile.entity.SavedOccupation;
import com.cnpm.careerrecommendation.module.profile.repository.SavedOccupationRepository;
import com.cnpm.careerrecommendation.module.profile.service.SavedOccupationService;
import com.cnpm.careerrecommendation.repository.MarketDemandIndicatorRepository;
import com.cnpm.careerrecommendation.repository.OccupationRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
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
    SavedOccupationService service;
    User owner;
    Occupation occupation;

    @BeforeEach
    void setUp() {
        service = new SavedOccupationService(saved, occupations, entityManager, indicators);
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
        when(latest.getDemandScore()).thenReturn(new BigDecimal("72.50"));
        when(indicators.findLatestSnapshotsByOccupationIds(List.of(20L, 21L))).thenReturn(List.of(latest));

        assertThat(service.list(10L)).satisfiesExactly(
                item -> assertThat(item.demandScore()).isEqualByComparingTo("72.50"),
                item -> assertThat(item.demandScore()).isNull());
        verify(indicators).findLatestSnapshotsByOccupationIds(List.of(20L, 21L));
        verifyNoMoreInteractions(indicators);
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
