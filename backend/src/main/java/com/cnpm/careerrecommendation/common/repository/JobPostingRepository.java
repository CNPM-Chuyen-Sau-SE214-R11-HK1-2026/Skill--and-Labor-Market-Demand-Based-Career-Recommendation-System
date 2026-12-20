package com.cnpm.careerrecommendation.common.repository;

import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JobPostingRepository extends JpaRepository<JobPostingEntity, Long> {
    List<JobPostingEntity> findAllByOrderByCreatedAtDescIdDesc();
    List<JobPostingEntity> findByModerationStatusOrderByCreatedAtDescIdDesc(String moderationStatus);
    List<JobPostingEntity> findByModerationStatusAndCompanyModerationStatusOrderByCreatedAtDescIdDesc(
            String jobStatus, String companyStatus);
    long countByModerationStatus(String moderationStatus);
}
