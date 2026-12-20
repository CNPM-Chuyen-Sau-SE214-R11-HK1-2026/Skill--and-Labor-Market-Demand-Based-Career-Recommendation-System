package com.cnpm.careerrecommendation.module.jobs.repository;

import com.cnpm.careerrecommendation.module.jobs.entity.SavedJob;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SavedJobRepository extends JpaRepository<SavedJob, Long> {

    @Query("""
            SELECT sj FROM SavedJob sj
            JOIN FETCH sj.jobPosting j
            JOIN FETCH j.company c
            LEFT JOIN FETCH j.occupation o
            WHERE sj.user.id = :userId
            ORDER BY sj.createdAt DESC, sj.id DESC
            """)
    List<SavedJob> findAllOwned(@Param("userId") Long userId);

    @Query("""
            SELECT sj FROM SavedJob sj
            JOIN FETCH sj.jobPosting j
            JOIN FETCH j.company c
            LEFT JOIN FETCH j.occupation o
            WHERE sj.user.id = :userId
              AND j.id = :jobId
            """)
    Optional<SavedJob> findOwned(@Param("userId") Long userId, @Param("jobId") Long jobId);
}
