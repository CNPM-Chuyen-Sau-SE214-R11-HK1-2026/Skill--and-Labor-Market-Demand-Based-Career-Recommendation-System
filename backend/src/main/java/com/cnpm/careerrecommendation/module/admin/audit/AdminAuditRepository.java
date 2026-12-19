package com.cnpm.careerrecommendation.module.admin.audit;

import java.time.Instant;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AdminAuditRepository extends JpaRepository<AdminAuditEvent, Long> {
    @Query("""
            SELECT e FROM AdminAuditEvent e WHERE (:action IS NULL OR e.actionCode = :action)
            AND (CAST(:actor AS String) IS NULL
                 OR LOWER(e.actorLabel) LIKE LOWER(CONCAT('%', CAST(:actor AS String), '%')))
            AND (CAST(:fromTime AS Instant) IS NULL OR e.occurredAt >= :fromTime)
            AND (CAST(:toTime AS Instant) IS NULL OR e.occurredAt < :toTime)""")
    Page<AdminAuditEvent> search(@Param("action") String action, @Param("actor") String actor,
                                 @Param("fromTime") Instant from, @Param("toTime") Instant to, Pageable pageable);
}
