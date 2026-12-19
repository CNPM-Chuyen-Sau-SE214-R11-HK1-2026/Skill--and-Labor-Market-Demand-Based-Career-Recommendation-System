package com.cnpm.careerrecommendation.module.admin.insights;

import com.cnpm.careerrecommendation.common.dto.PageResponse;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
@Transactional(readOnly = true)
public class AdminInsightsController {
    public enum Issue { OCCUPATION_WITHOUT_SKILLS, OCCUPATION_WITHOUT_LMI, SKILL_WITHOUT_OCCUPATIONS }
    public record IssueItem(Long id, String code, String label) {}
    public record Count(String code, String label, long count) {}
    public record Quality(long occupationsWithoutSkills, long occupationsWithoutLmi, long unusedSkills,
            List<Count> occupationGroups, List<Count> skillTypes, long lmiRecords,
            LocalDate oldestSnapshot, LocalDate newestSnapshot, OffsetDateTime generatedAt) {}
    public record Recommendations(OffsetDateTime from, OffsetDateTime to, long loggedResults,
            Double averageScore, List<Count> topOccupations) {}

    private final AdminInsightsRepository insights;

    public AdminInsightsController(AdminInsightsRepository insights) {
        this.insights = insights;
    }

    @GetMapping("/data-quality")
    public Quality quality() {
        var freshness = insights.freshness();
        return new Quality(insights.countOccupationsWithoutSkills(), insights.countOccupationsWithoutLmi(),
                insights.countUnusedSkills(), counts(insights.occupationGroups()), counts(insights.skillTypes()),
                freshness.getCount(), freshness.getOldest(), freshness.getNewest(), OffsetDateTime.now(ZoneOffset.UTC));
    }

    @GetMapping("/data-quality/issues")
    public PageResponse<IssueItem> issues(@RequestParam Issue issue, @RequestParam(defaultValue = "") String query,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        String term = query.trim();
        if (term.length() > 200 || page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_QUALITY_FILTER", "Bộ lọc chất lượng dữ liệu không hợp lệ.");
        }
        var pagination = PageRequest.of(page, size);
        Page<AdminInsightsRepository.Item> data = switch (issue) {
            case OCCUPATION_WITHOUT_SKILLS -> insights.occupationsWithoutSkills(term, pagination);
            case OCCUPATION_WITHOUT_LMI -> insights.occupationsWithoutLmi(term, pagination);
            case SKILL_WITHOUT_OCCUPATIONS -> insights.unusedSkills(term, pagination);
        };
        return PageResponse.from(data.map(item -> new IssueItem(item.getId(), item.getCode(), item.getLabel())));
    }

    @GetMapping("/analytics/recommendations")
    public Recommendations recommendations(@RequestParam(defaultValue = "30") int days) {
        if (days != 30 && days != 90) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RECOMMENDATION_PERIOD", "Chọn kỳ 30 hoặc 90 ngày.");
        }
        OffsetDateTime to = OffsetDateTime.now(ZoneOffset.UTC);
        OffsetDateTime from = to.minusDays(days);
        var activity = insights.recommendations(from, to);
        return new Recommendations(from, to, activity.getCount(), activity.getAverageScore(),
                counts(insights.topRecommendations(from, to, PageRequest.of(0, 10))));
    }

    private static List<Count> counts(List<AdminInsightsRepository.Distribution> values) {
        return values.stream().map(value -> new Count(value.getKey(), value.getLabel(), value.getCount())).toList();
    }
}
