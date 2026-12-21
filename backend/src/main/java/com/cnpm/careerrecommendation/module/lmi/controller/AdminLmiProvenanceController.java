package com.cnpm.careerrecommendation.module.lmi.controller;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/lmi/records")
@PreAuthorize("hasRole('ADMIN')")
public class AdminLmiProvenanceController {
    private final JdbcTemplate db;
    public AdminLmiProvenanceController(JdbcTemplate db) { this.db = db; }

    @GetMapping("/{id}/provenance")
    @Transactional(readOnly = true)
    public Map<String, Object> detail(@PathVariable long id) {
        var rows = db.queryForList("""
            select m.data_origin as origin, m.region, m.snapshot_date as observation_date,
                s.provider, s.source_url, s.source_version, s.collected_at,
                s.payload->>'openJobPostingsCount' as sample_count,
                s.payload->>'providerResultCount' as provider_result_count,
                s.payload->>'referenceCount' as reference_count,
                s.payload->>'observationWindowDays' as window_days,
                p.id as publication_id, p.evidence, p.published_at
            from market_demand_indicators m
            left join data_sync_observations s on s.id=m.source_observation_id
            left join data_publication_items i on i.target_kind='SAMPLED_LMI' and i.target_id=m.id
            left join data_publications p on p.id=i.publication_id and p.rolled_back_at is null
            where m.id=? order by p.id desc nulls last limit 1
            """, id);
        if (rows.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "LMI_NOT_FOUND", "Không tìm thấy bản ghi LMI.");
        return rows.get(0);
    }
}
