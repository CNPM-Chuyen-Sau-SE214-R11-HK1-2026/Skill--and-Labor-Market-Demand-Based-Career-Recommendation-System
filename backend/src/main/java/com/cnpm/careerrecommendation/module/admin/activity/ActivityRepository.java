package com.cnpm.careerrecommendation.module.admin.activity;

import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.cnpm.careerrecommendation.common.entity.User;

public interface ActivityRepository extends JpaRepository<User, Long> {
    @Modifying @Query(value="UPDATE users SET last_activity_at = CURRENT_TIMESTAMP WHERE id = :id AND is_active = TRUE AND (last_activity_at IS NULL OR last_activity_at < CURRENT_TIMESTAMP - INTERVAL '60 seconds')", nativeQuery=true)
    int touch(@Param("id") Long id);
    @Query(value="SELECT COUNT(*) FROM users WHERE is_active = TRUE AND last_activity_at >= CURRENT_TIMESTAMP - INTERVAL '5 minutes'", nativeQuery=true)
    long countRecent();
    @Modifying @Query(value="UPDATE users SET last_activity_at = NULL WHERE last_activity_at < :cutoff", nativeQuery=true)
    int clearOlderThan(@Param("cutoff") Instant cutoff);
}
