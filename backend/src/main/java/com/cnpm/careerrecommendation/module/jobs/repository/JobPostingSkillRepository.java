package com.cnpm.careerrecommendation.module.jobs.repository;

import com.cnpm.careerrecommendation.module.jobs.entity.JobPostingSkill;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface JobPostingSkillRepository extends JpaRepository<JobPostingSkill, Long> {

    @Query("""
            SELECT jps FROM JobPostingSkill jps
            JOIN FETCH jps.skill s
            WHERE jps.jobPosting.id IN :jobIds
            ORDER BY jps.required DESC, s.name ASC, jps.id ASC
            """)
    List<JobPostingSkill> findByJobPostingIdInWithSkill(@Param("jobIds") Collection<Long> jobIds);

    @Query("""
            SELECT jps FROM JobPostingSkill jps
            JOIN FETCH jps.skill s
            WHERE jps.jobPosting.id = :jobId
            ORDER BY jps.required DESC, s.name ASC, jps.id ASC
            """)
    List<JobPostingSkill> findByJobPostingIdWithSkill(@Param("jobId") Long jobId);
}
