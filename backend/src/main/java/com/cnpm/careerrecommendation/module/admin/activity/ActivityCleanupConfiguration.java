package com.cnpm.careerrecommendation.module.admin.activity;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration
@EnableScheduling
@ConditionalOnProperty(prefix = "careerrec.activity.cleanup", name = "enabled", havingValue = "true")
public class ActivityCleanupConfiguration {
}
