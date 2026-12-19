package com.cnpm.careerrecommendation.module.admin.insights;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;

class AdminInsightsControllerTest {
    private AdminInsightsRepository repository;
    private AdminInsightsController controller;

    @BeforeEach
    void setUp() {
        repository = mock(AdminInsightsRepository.class);
        controller = new AdminInsightsController(repository);
    }

    @Test
    void qualityReturnsWholeCatalogCountsAndDistributions() {
        when(repository.countOccupationsWithoutSkills()).thenReturn(2L);
        when(repository.countOccupationsWithoutLmi()).thenReturn(3L);
        when(repository.countUnusedSkills()).thenReturn(4L);
        when(repository.occupationGroups()).thenReturn(List.of(new DistributionRow("IT", "Công nghệ", 8)));
        when(repository.skillTypes()).thenReturn(List.of(new DistributionRow("TECHNICAL", "TECHNICAL", 5)));
        when(repository.freshness()).thenReturn(new FreshnessRow(
                LocalDate.parse("2026-01-01"), LocalDate.parse("2026-12-01"), 12));

        var result = controller.quality();

        assertEquals(2L, result.occupationsWithoutSkills());
        assertEquals(3L, result.occupationsWithoutLmi());
        assertEquals(4L, result.unusedSkills());
        assertEquals("IT", result.occupationGroups().get(0).code());
        assertEquals(5L, result.skillTypes().get(0).count());
        assertEquals(LocalDate.parse("2026-01-01"), result.oldestSnapshot());
        assertEquals(12L, result.lmiRecords());
        assertNotNull(result.generatedAt());
    }

    @Test
    void issuesRoutesEachSupportedKindAndTrimsQuery() {
        var page = new PageImpl<AdminInsightsRepository.Item>(
                List.of(new ItemRow(7L, "OCC-7", "Nghề mẫu")), PageRequest.of(0, 20), 1);
        when(repository.occupationsWithoutSkills(eq("dev"), any())).thenReturn(page);
        when(repository.occupationsWithoutLmi(eq("dev"), any())).thenReturn(page);
        when(repository.unusedSkills(eq("dev"), any())).thenReturn(page);

        for (AdminInsightsController.Issue issue : AdminInsightsController.Issue.values()) {
            var result = controller.issues(issue, "  dev  ", 0, 20);
            assertEquals(1L, result.totalElements());
            assertEquals("OCC-7", result.content().get(0).code());
        }

        verify(repository).occupationsWithoutSkills(eq("dev"), eq(PageRequest.of(0, 20)));
        verify(repository).occupationsWithoutLmi(eq("dev"), eq(PageRequest.of(0, 20)));
        verify(repository).unusedSkills(eq("dev"), eq(PageRequest.of(0, 20)));
    }

    @Test
    void issueFiltersRejectInvalidPageSizeAndQueryLength() {
        ApiException invalidPage = assertThrows(ApiException.class,
                () -> controller.issues(AdminInsightsController.Issue.OCCUPATION_WITHOUT_LMI, "", -1, 20));
        ApiException invalidSize = assertThrows(ApiException.class,
                () -> controller.issues(AdminInsightsController.Issue.SKILL_WITHOUT_OCCUPATIONS, "", 0, 101));
        ApiException longQuery = assertThrows(ApiException.class,
                () -> controller.issues(AdminInsightsController.Issue.OCCUPATION_WITHOUT_SKILLS, "x".repeat(201), 0, 20));

        assertEquals(HttpStatus.BAD_REQUEST, invalidPage.getStatus());
        assertEquals("INVALID_QUALITY_FILTER", invalidSize.getErrorCode());
        assertEquals("INVALID_QUALITY_FILTER", longQuery.getErrorCode());
    }

    @Test
    void recommendationsAcceptOnlySupportedPeriodsAndReturnSummary() {
        when(repository.recommendations(any(), any())).thenReturn(new SummaryRow(9L, 82.5));
        when(repository.topRecommendations(any(), any(), any()))
                .thenReturn(List.of(new DistributionRow("OCC-1", "Nghề mẫu", 4)));

        var thirtyDays = controller.recommendations(30);
        var ninetyDays = controller.recommendations(90);

        assertEquals(9L, thirtyDays.loggedResults());
        assertEquals(82.5, thirtyDays.averageScore());
        assertEquals("OCC-1", ninetyDays.topOccupations().get(0).code());
        assertEquals(30, java.time.Duration.between(thirtyDays.from(), thirtyDays.to()).toDays());
        assertEquals(90, java.time.Duration.between(ninetyDays.from(), ninetyDays.to()).toDays());
        assertEquals(ZoneOffset.UTC, thirtyDays.to().getOffset());

        ApiException invalidPeriod = assertThrows(ApiException.class, () -> controller.recommendations(60));
        assertEquals(HttpStatus.BAD_REQUEST, invalidPeriod.getStatus());
    }

    private record DistributionRow(String key, String label, long count)
            implements AdminInsightsRepository.Distribution {
        @Override public String getKey() { return key; }
        @Override public String getLabel() { return label; }
        @Override public long getCount() { return count; }
    }

    private record FreshnessRow(LocalDate oldest, LocalDate newest, long count)
            implements AdminInsightsRepository.Freshness {
        @Override public LocalDate getOldest() { return oldest; }
        @Override public LocalDate getNewest() { return newest; }
        @Override public long getCount() { return count; }
    }

    private record SummaryRow(long count, Double averageScore)
            implements AdminInsightsRepository.RecommendationSummary {
        @Override public long getCount() { return count; }
        @Override public Double getAverageScore() { return averageScore; }
    }

    private record ItemRow(Long id, String code, String label)
            implements AdminInsightsRepository.Item {
        @Override public Long getId() { return id; }
        @Override public String getCode() { return code; }
        @Override public String getLabel() { return label; }
    }
}
