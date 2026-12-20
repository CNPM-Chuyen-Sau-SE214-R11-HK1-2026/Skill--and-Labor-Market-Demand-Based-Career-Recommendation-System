package com.cnpm.careerrecommendation.common.repository;

import com.cnpm.careerrecommendation.common.entity.CompanyEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CompanyRepository extends JpaRepository<CompanyEntity, Long> {
    List<CompanyEntity> findAllByOrderByCreatedAtDescIdDesc();
    List<CompanyEntity> findByModerationStatusOrderByCreatedAtDescIdDesc(String moderationStatus);
    long countByModerationStatus(String moderationStatus);
}
