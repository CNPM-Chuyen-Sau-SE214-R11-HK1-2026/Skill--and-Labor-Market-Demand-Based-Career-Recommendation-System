package com.cnpm.careerrecommendation.entity;

import com.cnpm.careerrecommendation.common.entity.User;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Entity representing candidate profile, preferences, and career goals.
 * Corresponds to the 'candidate_profiles' table in PostgreSQL.
 */
@Entity
@Table(
    name = "candidate_profiles",
    indexes = {
        @Index(name = "idx_candidate_profiles_user_id", columnList = "user_id")
    }
)
public class CandidateProfile {

    public static final String WORK_MODE_REMOTE = "REMOTE";
    public static final String WORK_MODE_HYBRID = "HYBRID";
    public static final String WORK_MODE_ONSITE = "ONSITE";
    public static final String SALARY_CURRENCY_VND = "VND";
    public static final String SALARY_CURRENCY_USD = "USD";
    public static final String SALARY_PERIOD_MONTH = "MONTH";
    public static final String SALARY_PERIOD_YEAR = "YEAR";
    public static final String PRIORITY_BALANCED = "BALANCED";
    public static final String PRIORITY_SKILL_MATCH = "SKILL_MATCH";
    public static final String PRIORITY_MARKET_DEMAND = "MARKET_DEMAND";
    public static final String PRIORITY_SALARY = "SALARY";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(name = "headline", length = 255)
    private String headline;

    @Column(name = "bio", columnDefinition = "TEXT")
    private String bio;

    @Column(name = "years_of_experience", nullable = false, precision = 4, scale = 1)
    private BigDecimal yearsOfExperience = BigDecimal.ZERO;

    @Column(name = "target_industry", length = 100)
    private String targetIndustry;

    @Column(name = "preferred_location", length = 100)
    private String preferredLocation;

    @Column(name = "preferred_province_code", length = 10)
    private String preferredProvinceCode;

    @Column(name = "preferred_work_mode", nullable = false, length = 30)
    private String preferredWorkMode = WORK_MODE_HYBRID;

    @Column(name = "expected_salary_min", precision = 12, scale = 2)
    private BigDecimal expectedSalaryMin;

    @Column(name = "expected_salary_max", precision = 12, scale = 2)
    private BigDecimal expectedSalaryMax;

    @Column(name = "salary_currency", nullable = false, length = 3)
    private String salaryCurrency = SALARY_CURRENCY_VND;

    @Column(name = "salary_period", nullable = false, length = 5)
    private String salaryPeriod = SALARY_PERIOD_MONTH;

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(
        name = "candidate_preferred_wards",
        joinColumns = @JoinColumn(name = "profile_id")
    )
    private Set<PreferredWard> preferredWards = new LinkedHashSet<>();

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(
        name = "candidate_target_occupations",
        joinColumns = @JoinColumn(name = "profile_id")
    )
    @Column(name = "occupation_id", nullable = false)
    private Set<Long> targetOccupationIds = new LinkedHashSet<>();

    @Column(name = "resume_url", length = 500)
    private String resumeUrl;

    @Column(name = "career_goal", columnDefinition = "TEXT")
    private String careerGoal;

    @Column(name = "recommendation_priority", nullable = false, length = 30)
    private String recommendationPriority = PRIORITY_BALANCED;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public CandidateProfile() {
    }

    public CandidateProfile(User user) {
        this.user = user;
        this.yearsOfExperience = BigDecimal.ZERO;
        this.preferredWorkMode = WORK_MODE_HYBRID;
        this.salaryCurrency = SALARY_CURRENCY_VND;
        this.salaryPeriod = SALARY_PERIOD_MONTH;
    }

    @PrePersist
    protected void onCreate() {
        OffsetDateTime now = OffsetDateTime.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        if (this.updatedAt == null) {
            this.updatedAt = now;
        }
        if (this.yearsOfExperience == null) {
            this.yearsOfExperience = BigDecimal.ZERO;
        }
        if (this.preferredWorkMode == null) {
            this.preferredWorkMode = WORK_MODE_HYBRID;
        }
        if (this.salaryCurrency == null) {
            this.salaryCurrency = SALARY_CURRENCY_VND;
        }
        if (this.salaryPeriod == null) {
            this.salaryPeriod = SALARY_PERIOD_MONTH;
        }
        if (this.recommendationPriority == null) {
            this.recommendationPriority = PRIORITY_BALANCED;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public String getHeadline() {
        return headline;
    }

    public void setHeadline(String headline) {
        this.headline = headline;
    }

    public String getBio() {
        return bio;
    }

    public void setBio(String bio) {
        this.bio = bio;
    }

    public BigDecimal getYearsOfExperience() {
        return yearsOfExperience;
    }

    public void setYearsOfExperience(BigDecimal yearsOfExperience) {
        this.yearsOfExperience = yearsOfExperience;
    }

    public String getTargetIndustry() {
        return targetIndustry;
    }

    public void setTargetIndustry(String targetIndustry) {
        this.targetIndustry = targetIndustry;
    }

    public String getPreferredLocation() {
        return preferredLocation;
    }

    public void setPreferredLocation(String preferredLocation) {
        this.preferredLocation = preferredLocation;
    }

    public String getPreferredProvinceCode() {
        return preferredProvinceCode;
    }

    public void setPreferredProvinceCode(String preferredProvinceCode) {
        this.preferredProvinceCode = preferredProvinceCode;
    }

    public String getPreferredWorkMode() {
        return preferredWorkMode;
    }

    public void setPreferredWorkMode(String preferredWorkMode) {
        this.preferredWorkMode = preferredWorkMode;
    }

    public BigDecimal getExpectedSalaryMin() {
        return expectedSalaryMin;
    }

    public void setExpectedSalaryMin(BigDecimal expectedSalaryMin) {
        this.expectedSalaryMin = expectedSalaryMin;
    }

    public BigDecimal getExpectedSalaryMax() {
        return expectedSalaryMax;
    }

    public void setExpectedSalaryMax(BigDecimal expectedSalaryMax) {
        this.expectedSalaryMax = expectedSalaryMax;
    }

    public String getSalaryCurrency() {
        return salaryCurrency;
    }

    public void setSalaryCurrency(String salaryCurrency) {
        this.salaryCurrency = salaryCurrency;
    }

    public String getSalaryPeriod() {
        return salaryPeriod;
    }

    public void setSalaryPeriod(String salaryPeriod) {
        this.salaryPeriod = salaryPeriod;
    }

    public Set<PreferredWard> getPreferredWards() {
        return preferredWards;
    }

    public void setPreferredWards(Set<PreferredWard> preferredWards) {
        this.preferredWards = preferredWards == null ? new LinkedHashSet<>() : new LinkedHashSet<>(preferredWards);
    }

    public Set<Long> getTargetOccupationIds() {
        return targetOccupationIds;
    }

    public void setTargetOccupationIds(Set<Long> targetOccupationIds) {
        this.targetOccupationIds = targetOccupationIds == null ? new LinkedHashSet<>() : new LinkedHashSet<>(targetOccupationIds);
    }

    public String getResumeUrl() {
        return resumeUrl;
    }

    public void setResumeUrl(String resumeUrl) {
        this.resumeUrl = resumeUrl;
    }

    public String getCareerGoal() {
        return careerGoal;
    }

    public void setCareerGoal(String careerGoal) {
        this.careerGoal = careerGoal;
    }

    public String getRecommendationPriority() {
        return recommendationPriority;
    }

    public void setRecommendationPriority(String recommendationPriority) {
        this.recommendationPriority = recommendationPriority;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(OffsetDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(OffsetDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}

