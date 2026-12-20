package com.cnpm.careerrecommendation.common.repository;

import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface JobPostingRepository extends JpaRepository<JobPostingEntity, Long> {
    List<JobPostingEntity> findAllByOrderByCreatedAtDescIdDesc();
    List<JobPostingEntity> findByModerationStatusOrderByCreatedAtDescIdDesc(String moderationStatus);
    List<JobPostingEntity> findByModerationStatusAndCompanyModerationStatusOrderByCreatedAtDescIdDesc(
            String jobStatus, String companyStatus);
    long countByModerationStatus(String moderationStatus);

    @Query("""
            SELECT j FROM JobPostingEntity j
            JOIN FETCH j.company c
            LEFT JOIN FETCH j.occupation o
            ORDER BY j.createdAt DESC, j.id DESC
            """)
    List<JobPostingEntity> findAllWithDetailsOrderByCreatedAtDescIdDesc();

    @Query("""
            SELECT j FROM JobPostingEntity j
            JOIN FETCH j.company c
            LEFT JOIN FETCH j.occupation o
            WHERE j.moderationStatus = :status
            ORDER BY j.createdAt DESC, j.id DESC
            """)
    List<JobPostingEntity> findByModerationStatusWithDetailsOrderByCreatedAtDescIdDesc(@Param("status") String status);

    @Query("""
            SELECT j FROM JobPostingEntity j
            JOIN FETCH j.company c
            LEFT JOIN FETCH j.occupation o
            WHERE j.moderationStatus = 'APPROVED'
              AND c.moderationStatus = 'APPROVED'
              AND j.jobStatus = 'OPEN'
              AND (j.applicationDeadline IS NULL OR j.applicationDeadline >= :today)
            ORDER BY j.createdAt DESC, j.id DESC
            """)
    List<JobPostingEntity> findPubliclyEligibleJobs(@Param("today") LocalDate today);
}
