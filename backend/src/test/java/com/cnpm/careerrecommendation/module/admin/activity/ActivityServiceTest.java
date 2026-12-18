package com.cnpm.careerrecommendation.module.admin.activity;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ActivityServiceTest {
    @Mock ActivityRepository repository;

    @Test void observeDelegatesOnlyAuthenticatedUserIdAndCountUsesAggregate() {
        ActivityService service = new ActivityService(repository);
        service.observe(17L);
        verify(repository).touch(17L);
        when(repository.countRecent()).thenReturn(2L);
        var summary=service.summary();
        assertEquals(2L, summary.get("activeUsers"));
        assertEquals(5, summary.get("windowMinutes"));
    }

    @Test void retentionCleanupClearsExpiredMarkers() {
        ActivityService service = new ActivityService(repository);
        service.clearExpired();
        verify(repository).clearOlderThan(org.mockito.ArgumentMatchers.any());
    }
}
