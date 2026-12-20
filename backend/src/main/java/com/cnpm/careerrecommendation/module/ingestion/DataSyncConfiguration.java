package com.cnpm.careerrecommendation.module.ingestion;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;

@Configuration
@EnableScheduling
class DataSyncConfiguration {
    @Bean
    ThreadPoolTaskScheduler dataSyncScheduler() {
        var scheduler = new ThreadPoolTaskScheduler();
        scheduler.setThreadNamePrefix("data-sync-schedule-");
        return scheduler;
    }
}
