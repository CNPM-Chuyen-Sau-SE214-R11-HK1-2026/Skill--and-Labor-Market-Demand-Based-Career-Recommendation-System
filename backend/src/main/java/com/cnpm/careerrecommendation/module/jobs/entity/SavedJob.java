package com.cnpm.careerrecommendation.module.jobs.entity;

import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.entity.User;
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
@Table(name = "saved_jobs", uniqueConstraints = @UniqueConstraint(
        name = "uq_saved_jobs_user_job", columnNames = {"user_id", "job_posting_id"}))
public class SavedJob {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_posting_id", nullable = false)
    private JobPostingEntity jobPosting;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected SavedJob() {
    }

    public SavedJob(User user, JobPostingEntity jobPosting) {
        this.user = user;
        this.jobPosting = jobPosting;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            // PostgreSQL timestamps retain microseconds; keep POST and later GET identical.
            createdAt = Instant.now().truncatedTo(ChronoUnit.MICROS);
        }
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public JobPostingEntity getJobPosting() { return jobPosting; }
    public Instant getCreatedAt() { return createdAt; }
}
