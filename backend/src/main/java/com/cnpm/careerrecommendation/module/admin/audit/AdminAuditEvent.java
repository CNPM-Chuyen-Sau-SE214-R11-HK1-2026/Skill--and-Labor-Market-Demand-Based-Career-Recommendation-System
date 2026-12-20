package com.cnpm.careerrecommendation.module.admin.audit;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "admin_audit_events", indexes = @Index(name = "idx_admin_audit_events_recent", columnList = "occurred_at,id"))
public class AdminAuditEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "occurred_at", nullable = false, updatable = false) private Instant occurredAt;
    @Column(name = "actor_id", nullable = false, updatable = false) private Long actorId;
    @Column(name = "actor_label", nullable = false, updatable = false, length = 150) private String actorLabel;
    @Column(name = "action_code", nullable = false, updatable = false, length = 60) private String actionCode;
    @Column(name = "target_type", nullable = false, updatable = false, length = 40) private String targetType;
    @Column(name = "target_id", updatable = false, length = 80) private String targetId;
    @Column(nullable = false, updatable = false, length = 16) private String outcome = "SUCCESS";
    @Column(nullable = false, updatable = false, length = 500) private String summary;
    protected AdminAuditEvent() { }
    public AdminAuditEvent(Long actorId, String actorLabel, String actionCode, String targetType, String targetId, String summary) {
        this.actorId = actorId; this.actorLabel = actorLabel; this.actionCode = actionCode;
        this.targetType = targetType; this.targetId = targetId; this.summary = summary;
    }
    void setOutcome(String outcome) { this.outcome = outcome; }
    @PrePersist void stamp() { if (occurredAt == null) occurredAt = Instant.now(); }
    public Long getId() { return id; } public Instant getOccurredAt() { return occurredAt; }
    public Long getActorId() { return actorId; } public String getActorLabel() { return actorLabel; }
    public String getActionCode() { return actionCode; } public String getTargetType() { return targetType; }
    public String getTargetId() { return targetId; } public String getOutcome() { return outcome; }
    public String getSummary() { return summary; }
}
