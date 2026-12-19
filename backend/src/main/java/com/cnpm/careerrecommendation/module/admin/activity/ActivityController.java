package com.cnpm.careerrecommendation.module.admin.activity;

import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import java.util.Map;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/activity")
public class ActivityController {
    private final ActivityService service;
    public ActivityController(ActivityService service) { this.service = service; }
    @PostMapping("/heartbeat") @PreAuthorize("hasAnyRole('ADMIN','CANDIDATE')")
    public void heartbeat(@AuthenticationPrincipal AuthenticatedUser user) { service.observe(user.userId()); }
    @GetMapping("/admin-summary") @PreAuthorize("hasRole('ADMIN')")
    public Map<String,Object> summary() { return service.summary(); }
}
