package com.cnpm.careerrecommendation.repository;

import com.cnpm.careerrecommendation.entity.OccupationSkill;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA Repository for {@link OccupationSkill} entity.
 */
@Repository
public interface OccupationSkillRepository extends JpaRepository<OccupationSkill, Long> {

    List<OccupationSkill> findByOccupationId(Long occupationId);

    long PUBLICATION_LOCK = 214_120_009L;

    @Query(value = "select cast(pg_advisory_xact_lock(" + PUBLICATION_LOCK + ") as text)", nativeQuery = true)
    String lockPublication();

    @Query(value = "select * from occupation_skills where occupation_id=:occupationId and skill_id=:skillId for update",
            nativeQuery = true)
    Optional<OccupationSkill> findForMutation(@Param("occupationId") Long occupationId, @Param("skillId") Long skillId);

    @Query(value = """
            select exists(select 1 from data_publication_items i
                join data_publications p on p.id=i.publication_id
                where i.target_kind='OCCUPATION_SKILL' and i.target_id=:id and p.rolled_back_at is null)
            """, nativeQuery = true)
    boolean hasActivePublication(@Param("id") Long id);

    boolean existsByOccupationIdAndSkillId(Long occupationId, Long skillId);

    void deleteByOccupationIdAndSkillId(Long occupationId, Long skillId);

    @Query("""
        SELECT os FROM OccupationSkill os
        JOIN FETCH os.skill s
        LEFT JOIN FETCH s.category
        WHERE os.occupation.id = :occupationId
        ORDER BY os.importanceWeight DESC
    """)
    List<OccupationSkill> findByOccupationIdWithSkills(@Param("occupationId") Long occupationId);

    @Query("""
        SELECT os FROM OccupationSkill os
        JOIN FETCH os.skill s
        LEFT JOIN FETCH s.category
        WHERE os.occupation.id IN :occupationIds
        ORDER BY os.occupation.id, os.importanceWeight DESC, os.id
    """)
    List<OccupationSkill> findByOccupationIdInWithSkills(
        @Param("occupationIds") List<Long> occupationIds);
}
