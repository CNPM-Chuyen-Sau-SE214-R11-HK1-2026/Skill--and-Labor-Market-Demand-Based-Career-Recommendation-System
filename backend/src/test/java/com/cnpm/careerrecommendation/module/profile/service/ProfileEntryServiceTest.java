package com.cnpm.careerrecommendation.module.profile.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.module.profile.dto.ProfileEntryRequest;
import com.cnpm.careerrecommendation.module.profile.entity.CandidateProfileEntry;
import com.cnpm.careerrecommendation.module.profile.repository.CandidateProfileEntryRepository;
import jakarta.persistence.EntityManager;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ProfileEntryServiceTest {

    @Mock
    private CandidateProfileEntryRepository repository;

    @Mock
    private EntityManager entityManager;

    @InjectMocks
    private ProfileEntryService service;

    @Test
    void createValidEntryPersistsAndClearsEndDateWhenCurrent() {
        User user = new User();
        when(entityManager.getReference(User.class, 10L)).thenReturn(user);
        when(repository.saveAndFlush(any(CandidateProfileEntry.class))).thenAnswer(inv -> inv.getArgument(0));

        ProfileEntryRequest req = new ProfileEntryRequest(
                "EXPERIENCE", "Backend Developer", "Acme Tech", "HCM",
                LocalDate.of(2023, 1, 1), LocalDate.of(2024, 1, 1), true, "Java APIs", null);

        var res = service.create(10L, req);
        assertEquals("EXPERIENCE", res.entryType());
        assertEquals("Backend Developer", res.title());
        assertNull(res.endDate());
    }

    @Test
    void createRejectsEndDateBeforeStartDate() {
        ProfileEntryRequest req = new ProfileEntryRequest(
                "EDUCATION", "BSc CS", "UIT", "HCM",
                LocalDate.of(2024, 9, 1), LocalDate.of(2023, 1, 1), false, null, null);
        assertThrows(ApiException.class, () -> service.create(10L, req));
    }

    @Test
    void updateRejectsEntryNotOwnedByUser() {
        when(repository.findByIdAndUserId(99L, 10L)).thenReturn(Optional.empty());
        ProfileEntryRequest req = new ProfileEntryRequest(
                "CERTIFICATION", "AWS SAA", "Amazon", null, null, null, false, null, null);
        assertThrows(ApiException.class, () -> service.update(10L, 99L, req));
    }

    @Test
    void listFiltersByType() {
        when(repository.findByUserIdAndEntryTypeOrderByStartDateDescIdDesc(10L, "PROJECT"))
                .thenReturn(List.of());
        assertEquals(0, service.list(10L, "project").size());
        verify(repository).findByUserIdAndEntryTypeOrderByStartDateDescIdDesc(10L, "PROJECT");
    }
}
