package com.cnpm.careerrecommendation.module.admin.moderation;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JobPostingRepository extends JpaRepository<JobPostingEntity, Long> {
    List<JobPostingEntity> findAllByOrderByCreatedAtDescIdDesc();
    List<JobPostingEntity> findByModerationStatusOrderByCreatedAtDescIdDesc(String moderationStatus);
    List<JobPostingEntity> findByModerationStatusAndCompanyModerationStatusOrderByCreatedAtDescIdDesc(
            String jobStatus, String companyStatus);
    long countByModerationStatus(String moderationStatus);
}
