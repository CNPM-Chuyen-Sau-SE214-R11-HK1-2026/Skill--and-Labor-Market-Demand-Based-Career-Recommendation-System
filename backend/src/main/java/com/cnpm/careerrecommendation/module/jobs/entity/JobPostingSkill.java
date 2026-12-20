package com.cnpm.careerrecommendation.module.jobs.entity;

import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.entity.Skill;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Entity
@Table(name = "job_posting_skills", uniqueConstraints = @UniqueConstraint(
        name = "uq_job_posting_skills", columnNames = {"job_posting_id", "skill_id"}))
public class JobPostingSkill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_posting_id", nullable = false)
    private JobPostingEntity jobPosting;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "skill_id", nullable = false)
    private Skill skill;

    @Column(name = "is_required", nullable = false)
    private boolean required = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected JobPostingSkill() {
    }

    public JobPostingSkill(JobPostingEntity jobPosting, Skill skill, boolean required) {
        this.jobPosting = jobPosting;
        this.skill = skill;
        this.required = required;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now().truncatedTo(ChronoUnit.MICROS);
        }
    }

    public Long getId() { return id; }
    public JobPostingEntity getJobPosting() { return jobPosting; }
    public Skill getSkill() { return skill; }
    public boolean isRequired() { return required; }
    public Instant getCreatedAt() { return createdAt; }
}
