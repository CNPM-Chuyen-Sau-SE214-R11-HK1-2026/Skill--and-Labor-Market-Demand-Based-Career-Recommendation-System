package com.cnpm.careerrecommendation.repository;

import com.cnpm.careerrecommendation.entity.Occupation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA Repository for {@link Occupation} entity.
 */
@Repository
public interface OccupationRepository extends JpaRepository<Occupation, Long> {
    @Query(value = "select * from occupations where id = :id for update", nativeQuery = true)
    Optional<Occupation> findForDeletion(@Param("id") Long id);

    @Query(value = """
            select exists (
                select 1 from occupation_skills where occupation_id=:id
                union all select 1 from market_demand_indicators where occupation_id=:id
                union all select 1 from recommendation_logs where occupation_id=:id
                union all select 1 from saved_occupations where occupation_id=:id
                union all select 1 from data_sync_observations where occupation_id=:id
            )
            """, nativeQuery = true)
    boolean hasDeletionDependencies(@Param("id") Long id);

    interface GroupOption {
        Long getId();
        String getName();
    }

    @Query("select g.id as id, g.name as name from OccupationGroup g order by g.name, g.id")
    List<GroupOption> findGroupOptions();

    @Query(nativeQuery = true, value = """
        SELECT o.* FROM occupations o
        WHERE (CAST(:groupId AS bigint) IS NULL OR o.group_id = :groupId)
          AND (CAST(:keyword AS text) IS NULL OR o.title ILIKE CONCAT('%', :keyword, '%')
               OR o.code ILIKE CONCAT('%', :keyword, '%')
               OR o.description ILIKE CONCAT('%', :keyword, '%'))
        ORDER BY (SELECT m.demand_score FROM market_demand_indicators m
                  WHERE m.occupation_id = o.id AND m.source_observation_id IS NULL
                  ORDER BY m.snapshot_date DESC, m.id DESC LIMIT 1)
                 DESC NULLS LAST, o.title, o.id
        """, countQuery = """
        SELECT COUNT(*) FROM occupations o
        WHERE (CAST(:groupId AS bigint) IS NULL OR o.group_id = :groupId)
          AND (CAST(:keyword AS text) IS NULL OR o.title ILIKE CONCAT('%', :keyword, '%')
               OR o.code ILIKE CONCAT('%', :keyword, '%')
               OR o.description ILIKE CONCAT('%', :keyword, '%'))
        """)
    Page<Occupation> searchByDemand(@Param("groupId") Long groupId,
                                    @Param("keyword") String keyword, Pageable pageable);

    Optional<Occupation> findByCode(String code);

    List<Occupation> findByCodeIn(Collection<String> codes);

    boolean existsByCode(String code);

    List<Occupation> findByGroupId(Long groupId);

    List<Occupation> findByIndustry(String industry);

    List<Occupation> findByTitleContainingIgnoreCase(String keyword);

    @Query(
        value = """
            SELECT o FROM Occupation o LEFT JOIN FETCH o.group
            WHERE (:groupId IS NULL OR o.group.id = :groupId)
              AND (CAST(:keyword AS String) IS NULL
                   OR LOWER(o.title) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%'))
                   OR LOWER(o.code) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%'))
                   OR (o.description IS NOT NULL AND LOWER(o.description) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%'))))
        """,
        countQuery = """
            SELECT COUNT(o) FROM Occupation o
            WHERE (:groupId IS NULL OR o.group.id = :groupId)
              AND (CAST(:keyword AS String) IS NULL
                   OR LOWER(o.title) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%'))
                   OR LOWER(o.code) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%'))
                   OR (o.description IS NOT NULL AND LOWER(o.description) LIKE LOWER(CONCAT('%', CAST(:keyword AS String), '%'))))
        """
    )
    Page<Occupation> searchOccupations(@Param("groupId") Long groupId,
                                       @Param("keyword") String keyword,
                                       Pageable pageable);

    @Query("SELECT o FROM Occupation o LEFT JOIN FETCH o.group")
    List<Occupation> findAllWithGroup();

    @Query("SELECT o FROM Occupation o LEFT JOIN FETCH o.group WHERE o.id IN :ids")
    List<Occupation> findByIdInWithGroup(@Param("ids") List<Long> ids);
}
