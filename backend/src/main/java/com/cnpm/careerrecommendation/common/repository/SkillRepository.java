package com.cnpm.careerrecommendation.common.repository;

import com.cnpm.careerrecommendation.common.entity.Skill;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA Repository for {@link Skill} entity.
 */
@Repository
public interface SkillRepository extends JpaRepository<Skill, Long> {
    @org.springframework.data.jpa.repository.Query(value = "select * from skills where id = :id for update", nativeQuery = true)
    java.util.Optional<Skill> findForDeletion(@org.springframework.data.repository.query.Param("id") Long id);

    @org.springframework.data.jpa.repository.Query(value = """
            select exists (
                select 1 from occupation_skills where skill_id=:id
                union all select 1 from user_skills where skill_id=:id
                union all select 1 from job_posting_skills where skill_id=:id
                union all select 1 from data_sync_observations where skill_id=:id
            )
            """, nativeQuery = true)
    boolean hasDeletionDependencies(@org.springframework.data.repository.query.Param("id") Long id);

    Optional<Skill> findByCode(String code);

    boolean existsByCode(String code);

    List<Skill> findByCategoryId(Long categoryId);

    List<Skill> findByNameContainingIgnoreCase(String name);

    List<Skill> findByCategoryIdAndNameContainingIgnoreCase(Long categoryId, String name);
}
