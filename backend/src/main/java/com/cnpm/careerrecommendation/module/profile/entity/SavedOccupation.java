package com.cnpm.careerrecommendation.module.profile.entity;

import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.entity.Occupation;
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
@Table(name = "saved_occupations", uniqueConstraints = @UniqueConstraint(
        name = "uq_saved_occupations_user_occupation", columnNames = {"user_id", "occupation_id"}))
public class SavedOccupation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "occupation_id", nullable = false)
    private Occupation occupation;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected SavedOccupation() {
    }

    public SavedOccupation(User user, Occupation occupation) {
        this.user = user;
        this.occupation = occupation;
    }

    @PrePersist
    void onCreate() {
        // PostgreSQL timestamps retain microseconds; keep POST and later GET identical.
        createdAt = Instant.now().truncatedTo(ChronoUnit.MICROS);
    }

    public Occupation getOccupation() {
        return occupation;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
