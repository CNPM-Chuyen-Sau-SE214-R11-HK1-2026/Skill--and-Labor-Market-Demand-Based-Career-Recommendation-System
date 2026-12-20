package com.cnpm.careerrecommendation.module.jobs.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.policy.JobVisibilityPolicy;
import com.cnpm.careerrecommendation.module.jobs.entity.SavedJob;
import com.cnpm.careerrecommendation.module.jobs.repository.JobDiscoveryRepository;
import com.cnpm.careerrecommendation.module.jobs.repository.SavedJobRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class SavedJobServiceTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 20);
    private static final Clock FIXED_CLOCK =
            Clock.fixed(Instant.parse("2026-12-20T05:00:00Z"), ZoneId.of("Asia/Ho_Chi_Minh"));

    @Mock private SavedJobRepository savedJobRepository;
    @Mock private JobDiscoveryRepository discoveryRepository;
    @Mock private EntityManager entityManager;

    private SavedJobService service;

    @BeforeEach
    void setUp() {
        service = new SavedJobService(
                savedJobRepository, discoveryRepository, new JobVisibilityPolicy(FIXED_CLOCK), entityManager);
    }

    private User user(Long id) {
        User u = new User();
        u.setId(id);
        return u;
    }

    private JobPostingEntity job(Long id, String jobStatus, String modStatus, String compStatus, LocalDate deadline) {
        CompanyEntity c = new CompanyEntity();
        c.setId(1L);
        c.setName("Secret Co");
        c.setModerationStatus(compStatus);

        JobPostingEntity j = new JobPostingEntity();
        j.setId(id);
        j.setCompany(c);
        j.setTitle("Hidden Role");
        j.setLocation("HCM");
        j.setWorkMode("REMOTE");
        j.setSalaryMin(new BigDecimal("20000000"));
        j.setSalaryMax(new BigDecimal("30000000"));
        j.setJobStatus(jobStatus);
        j.setModerationStatus(modStatus);
        j.setApplicationDeadline(deadline);
        return j;
    }

    @Test
    void saveEligibleJobAndHandleIdempotentResave() {
        User owner = user(5L);
        JobPostingEntity eligible = job(10L, "OPEN", "APPROVED", "APPROVED", TODAY);
        when(entityManager.find(User.class, 5L, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);
        when(discoveryRepository.findByIdWithDetails(10L)).thenReturn(Optional.of(eligible));
        when(savedJobRepository.findOwned(5L, 10L)).thenReturn(Optional.empty());
        when(savedJobRepository.saveAndFlush(any(SavedJob.class))).thenAnswer(inv -> inv.getArgument(0));

        var created = service.save(5L, 10L);
        assertTrue(created.available());
        assertEquals(10L, created.jobId());
        assertEquals("Hidden Role", created.title());

        SavedJob existing = new SavedJob(owner, eligible);
        when(savedJobRepository.findOwned(5L, 10L)).thenReturn(Optional.of(existing));
        var repeated = service.save(5L, 10L);
        assertTrue(repeated.available());
        assertEquals(10L, repeated.jobId());
    }

    @Test
    void saveRejectsClosedExpiredHiddenAndInvalidIds() {
        assertEquals("INVALID_JOB_ID",
                assertThrows(ApiException.class, () -> service.save(5L, 0L)).getErrorCode());

        User owner = user(5L);
        when(entityManager.find(User.class, 5L, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);

        JobPostingEntity hidden = job(11L, "OPEN", "HIDDEN", "APPROVED", null);
        when(discoveryRepository.findByIdWithDetails(11L)).thenReturn(Optional.of(hidden));
        assertEquals("JOB_NOT_AVAILABLE",
                assertThrows(ApiException.class, () -> service.save(5L, 11L)).getErrorCode());

        JobPostingEntity expired = job(12L, "OPEN", "APPROVED", "APPROVED", TODAY.minusDays(1));
        when(discoveryRepository.findByIdWithDetails(12L)).thenReturn(Optional.of(expired));
        assertEquals("JOB_NOT_AVAILABLE",
                assertThrows(ApiException.class, () -> service.save(5L, 12L)).getErrorCode());

        JobPostingEntity closed = job(13L, "CLOSED", "APPROVED", "APPROVED", null);
        when(discoveryRepository.findByIdWithDetails(13L)).thenReturn(Optional.of(closed));
        assertEquals("JOB_NOT_AVAILABLE",
                assertThrows(ApiException.class, () -> service.save(5L, 13L)).getErrorCode());
    }

    @Test
    void listRedactsUnavailableJobsAndKeepsAvailableJobs() {
        User owner = user(5L);
        JobPostingEntity available = job(10L, "OPEN", "APPROVED", "APPROVED", TODAY);
        JobPostingEntity hiddenCompany = job(11L, "OPEN", "APPROVED", "HIDDEN", null);

        when(savedJobRepository.findAllOwned(5L))
                .thenReturn(List.of(new SavedJob(owner, available), new SavedJob(owner, hiddenCompany)));

        var items = service.list(5L);
        assertEquals(2, items.size());

        assertTrue(items.get(0).available());
        assertEquals("Hidden Role", items.get(0).title());
        assertEquals("Secret Co", items.get(0).companyName());

        assertFalse(items.get(1).available());
        assertEquals(11L, items.get(1).jobId());
        assertNull(items.get(1).title());
        assertNull(items.get(1).companyName());
        assertNull(items.get(1).location());
        assertNull(items.get(1).salaryMin());
        assertNull(items.get(1).salaryMax());
    }

    @Test
    void deleteIsIdempotentAndAllowsRemovingUnavailableBookmarks() {
        User owner = user(5L);
        JobPostingEntity expired = job(12L, "OPEN", "APPROVED", "APPROVED", TODAY.minusDays(5));
        SavedJob bookmark = new SavedJob(owner, expired);

        when(entityManager.find(User.class, 5L, LockModeType.PESSIMISTIC_WRITE)).thenReturn(owner);
        when(savedJobRepository.findOwned(5L, 12L)).thenReturn(Optional.of(bookmark));
        service.delete(5L, 12L);
        verify(savedJobRepository).delete(bookmark);

        // Repeated delete succeeds without throwing
        when(savedJobRepository.findOwned(5L, 12L)).thenReturn(Optional.empty());
        service.delete(5L, 12L);
        verify(savedJobRepository, never()).deleteById(any());
    }
}
