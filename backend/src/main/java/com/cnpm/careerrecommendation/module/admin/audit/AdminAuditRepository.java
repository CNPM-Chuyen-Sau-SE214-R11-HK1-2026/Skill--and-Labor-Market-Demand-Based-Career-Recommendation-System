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
                 OR LOCATE(LOWER(CAST(:actor AS String)), LOWER(e.actorLabel)) > 0)
            AND (:targetType IS NULL OR e.targetType = :targetType)
            AND (:targetId IS NULL OR e.targetId = :targetId)
            AND (:outcome IS NULL OR e.outcome = :outcome)
            AND (CAST(:fromTime AS Instant) IS NULL OR e.occurredAt >= :fromTime)
            AND (CAST(:toTime AS Instant) IS NULL OR e.occurredAt < :toTime)""")
    Page<AdminAuditEvent> search(@Param("action") String action, @Param("actor") String actor,
                                 @Param("targetType") String targetType, @Param("targetId") String targetId,
                                 @Param("fromTime") Instant from, @Param("toTime") Instant to,
                                 @Param("outcome") String outcome, Pageable pageable);
}
