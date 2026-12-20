package com.cnpm.careerrecommendation.module.jobs.repository;

import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.module.jobs.dto.JobFilterOptionsResponse.CompanyFilterOption;
import com.cnpm.careerrecommendation.module.jobs.dto.JobFilterOptionsResponse.OccupationFilterOption;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Read-side repository for public job discovery (UC-21) and detail viewing (UC-22).
 * All nullable parameters are explicitly cast to avoid PostgreSQL/Hibernate 6 lower(bytea) errors.
 */
public interface JobDiscoveryRepository extends JpaRepository<JobPostingEntity, Long> {

    @Query(value = """
            SELECT j FROM JobPostingEntity j
            JOIN FETCH j.company c
            LEFT JOIN FETCH j.occupation o
            WHERE j.moderationStatus = 'APPROVED'
              AND c.moderationStatus = 'APPROVED'
              AND j.jobStatus = 'OPEN'
              AND (j.applicationDeadline IS NULL OR j.applicationDeadline >= :today)
              AND (CAST(:keyword AS String) IS NULL
                   OR LOWER(j.title) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%'))
                   OR LOWER(c.name) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%'))
                   OR (j.description IS NOT NULL AND LOWER(j.description) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%')))
                   OR (j.requirements IS NOT NULL AND LOWER(j.requirements) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%'))))
              AND (CAST(:occupationId AS long) IS NULL OR o.id = :occupationId)
              AND (CAST(:companyId AS long) IS NULL OR c.id = :companyId)
              AND (CAST(:industry AS String) IS NULL
                   OR (c.industry IS NOT NULL AND LOWER(c.industry) = LOWER(CAST(:industry AS String)))
                   OR (o.industry IS NOT NULL AND LOWER(o.industry) = LOWER(CAST(:industry AS String))))
              AND (CAST(:location AS String) IS NULL
                   OR (j.location IS NOT NULL AND LOWER(j.location) LIKE LOWER(CONCAT('%', CAST(:location AS String), '%'))))
              AND (CAST(:workMode AS String) IS NULL OR j.workMode = CAST(:workMode AS String))
              AND (CAST(:experienceLevel AS String) IS NULL OR j.experienceLevel = CAST(:experienceLevel AS String))
              AND ((CAST(:salaryMin AS bigdecimal) IS NULL AND CAST(:salaryMax AS bigdecimal) IS NULL)
                   OR ((j.salaryMin IS NOT NULL OR j.salaryMax IS NOT NULL)
                       AND (CAST(:salaryMax AS bigdecimal) IS NULL OR j.salaryMin IS NULL OR j.salaryMin <= :salaryMax)
                       AND (CAST(:salaryMin AS bigdecimal) IS NULL OR j.salaryMax IS NULL OR j.salaryMax >= :salaryMin)))
            ORDER BY j.createdAt DESC, j.id DESC
            """,
            countQuery = """
            SELECT COUNT(j.id) FROM JobPostingEntity j
            JOIN j.company c
            LEFT JOIN j.occupation o
            WHERE j.moderationStatus = 'APPROVED'
              AND c.moderationStatus = 'APPROVED'
              AND j.jobStatus = 'OPEN'
              AND (j.applicationDeadline IS NULL OR j.applicationDeadline >= :today)
              AND (CAST(:keyword AS String) IS NULL
                   OR LOWER(j.title) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%'))
                   OR LOWER(c.name) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%'))
                   OR (j.description IS NOT NULL AND LOWER(j.description) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%')))
                   OR (j.requirements IS NOT NULL AND LOWER(j.requirements) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%'))))
              AND (CAST(:occupationId AS long) IS NULL OR o.id = :occupationId)
              AND (CAST(:companyId AS long) IS NULL OR c.id = :companyId)
              AND (CAST(:industry AS String) IS NULL
                   OR (c.industry IS NOT NULL AND LOWER(c.industry) = LOWER(CAST(:industry AS String)))
                   OR (o.industry IS NOT NULL AND LOWER(o.industry) = LOWER(CAST(:industry AS String))))
              AND (CAST(:location AS String) IS NULL
                   OR (j.location IS NOT NULL AND LOWER(j.location) LIKE LOWER(CONCAT('%', CAST(:location AS String), '%'))))
              AND (CAST(:workMode AS String) IS NULL OR j.workMode = CAST(:workMode AS String))
              AND (CAST(:experienceLevel AS String) IS NULL OR j.experienceLevel = CAST(:experienceLevel AS String))
              AND ((CAST(:salaryMin AS bigdecimal) IS NULL AND CAST(:salaryMax AS bigdecimal) IS NULL)
                   OR ((j.salaryMin IS NOT NULL OR j.salaryMax IS NOT NULL)
                       AND (CAST(:salaryMax AS bigdecimal) IS NULL OR j.salaryMin IS NULL OR j.salaryMin <= :salaryMax)
                       AND (CAST(:salaryMin AS bigdecimal) IS NULL OR j.salaryMax IS NULL OR j.salaryMax >= :salaryMin)))
            """)
    Page<JobPostingEntity> searchPublicJobs(
            @Param("today") LocalDate today,
            @Param("keyword") String keyword,
            @Param("occupationId") Long occupationId,
            @Param("companyId") Long companyId,
            @Param("industry") String industry,
            @Param("location") String location,
            @Param("workMode") String workMode,
            @Param("experienceLevel") String experienceLevel,
            @Param("salaryMin") BigDecimal salaryMin,
            @Param("salaryMax") BigDecimal salaryMax,
            Pageable pageable);

    @Query("""
            SELECT j FROM JobPostingEntity j
            JOIN FETCH j.company c
            LEFT JOIN FETCH j.occupation o
            WHERE j.id = :id
            """)
    Optional<JobPostingEntity> findByIdWithDetails(@Param("id") Long id);

    @Query("""
            SELECT DISTINCT new com.cnpm.careerrecommendation.module.jobs.dto.JobFilterOptionsResponse$OccupationFilterOption(
                o.id, o.code, o.title)
            FROM JobPostingEntity j
            JOIN j.company c
            JOIN j.occupation o
            WHERE j.moderationStatus = 'APPROVED'
              AND c.moderationStatus = 'APPROVED'
              AND j.jobStatus = 'OPEN'
              AND (j.applicationDeadline IS NULL OR j.applicationDeadline >= :today)
            """)
    List<OccupationFilterOption> findDistinctEligibleOccupations(@Param("today") LocalDate today);

    @Query("""
            SELECT DISTINCT new com.cnpm.careerrecommendation.module.jobs.dto.JobFilterOptionsResponse$CompanyFilterOption(
                c.id, c.name, c.industry)
            FROM JobPostingEntity j
            JOIN j.company c
            WHERE j.moderationStatus = 'APPROVED'
              AND c.moderationStatus = 'APPROVED'
              AND j.jobStatus = 'OPEN'
              AND (j.applicationDeadline IS NULL OR j.applicationDeadline >= :today)
            """)
    List<CompanyFilterOption> findDistinctEligibleCompanies(@Param("today") LocalDate today);

    @Query("""
            SELECT DISTINCT c.industry
            FROM JobPostingEntity j
            JOIN j.company c
            WHERE j.moderationStatus = 'APPROVED'
              AND c.moderationStatus = 'APPROVED'
              AND j.jobStatus = 'OPEN'
              AND (j.applicationDeadline IS NULL OR j.applicationDeadline >= :today)
              AND c.industry IS NOT NULL
            """)
    List<String> findDistinctEligibleCompanyIndustries(@Param("today") LocalDate today);

    @Query("""
            SELECT DISTINCT o.industry
            FROM JobPostingEntity j
            JOIN j.company c
            JOIN j.occupation o
            WHERE j.moderationStatus = 'APPROVED'
              AND c.moderationStatus = 'APPROVED'
              AND j.jobStatus = 'OPEN'
              AND (j.applicationDeadline IS NULL OR j.applicationDeadline >= :today)
              AND o.industry IS NOT NULL
            """)
    List<String> findDistinctEligibleOccupationIndustries(@Param("today") LocalDate today);

    @Query("""
            SELECT DISTINCT j.location
            FROM JobPostingEntity j
            JOIN j.company c
            WHERE j.moderationStatus = 'APPROVED'
              AND c.moderationStatus = 'APPROVED'
              AND j.jobStatus = 'OPEN'
              AND (j.applicationDeadline IS NULL OR j.applicationDeadline >= :today)
              AND j.location IS NOT NULL
            """)
    List<String> findDistinctEligibleLocations(@Param("today") LocalDate today);

    @Query("""
            SELECT DISTINCT j.workMode
            FROM JobPostingEntity j
            JOIN j.company c
            WHERE j.moderationStatus = 'APPROVED'
              AND c.moderationStatus = 'APPROVED'
              AND j.jobStatus = 'OPEN'
              AND (j.applicationDeadline IS NULL OR j.applicationDeadline >= :today)
              AND j.workMode IS NOT NULL
            """)
    List<String> findDistinctEligibleWorkModes(@Param("today") LocalDate today);

    @Query("""
            SELECT DISTINCT j.experienceLevel
            FROM JobPostingEntity j
            JOIN j.company c
            WHERE j.moderationStatus = 'APPROVED'
              AND c.moderationStatus = 'APPROVED'
              AND j.jobStatus = 'OPEN'
              AND (j.applicationDeadline IS NULL OR j.applicationDeadline >= :today)
              AND j.experienceLevel IS NOT NULL
            """)
    List<String> findDistinctEligibleExperienceLevels(@Param("today") LocalDate today);
}
