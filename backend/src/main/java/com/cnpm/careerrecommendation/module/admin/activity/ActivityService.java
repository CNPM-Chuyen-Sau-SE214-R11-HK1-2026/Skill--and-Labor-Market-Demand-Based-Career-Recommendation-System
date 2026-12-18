package com.cnpm.careerrecommendation.module.admin.activity;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ActivityService {
    private final ActivityRepository repository;
    public ActivityService(ActivityRepository repository) { this.repository = repository; }
    @Transactional public void observe(Long userId) { repository.touch(userId); }
    @Transactional(readOnly=true) public Map<String,Object> summary() { return Map.of("activeUsers", repository.countRecent(), "windowMinutes", 5, "generatedAt", Instant.now()); }
    @Scheduled(fixedDelay=300000) @Transactional public void clearExpired() { repository.clearOlderThan(Instant.now().minus(15, ChronoUnit.MINUTES)); }
}
