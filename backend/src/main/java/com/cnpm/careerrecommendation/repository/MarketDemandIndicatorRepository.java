package com.cnpm.careerrecommendation.repository;

import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA Repository for {@link MarketDemandIndicator} entity.
 */
@Repository
public interface MarketDemandIndicatorRepository extends JpaRepository<MarketDemandIndicator, Long> {

    List<MarketDemandIndicator> findByOccupationId(Long occupationId);

    List<MarketDemandIndicator> findByOccupationIdOrderBySnapshotDateAscRegionAsc(Long occupationId);

    @Query("SELECT DISTINCT m.region FROM MarketDemandIndicator m WHERE m.occupation.id = :occupationId AND m.region IS NOT NULL ORDER BY m.region")
    List<String> findDistinctRegionsByOccupationId(@Param("occupationId") Long occupationId);

    List<MarketDemandIndicator> findByOccupationIdAndRegionOrderBySnapshotDateAsc(Long occupationId, String region);

    Optional<MarketDemandIndicator> findByOccupationIdAndRegionAndSnapshotDate(Long occupationId, String region, LocalDate snapshotDate);

    List<MarketDemandIndicator> findByOccupationIdInAndSnapshotDateIn(Collection<Long> occupationIds, Collection<LocalDate> snapshotDates);

    List<MarketDemandIndicator> findByOccupationIdAndRegionOrderBySnapshotDateDesc(Long occupationId, String region);

    Optional<MarketDemandIndicator> findFirstByOccupationIdAndSourceObservationIdIsNullOrderBySnapshotDateDesc(Long occupationId);

    Optional<MarketDemandIndicator> findFirstByOccupationIdAndRegionOrderBySnapshotDateDesc(Long occupationId, String region);

    @Query("""
        SELECT m FROM MarketDemandIndicator m
        WHERE m.occupation.id IN :occupationIds
          AND m.sourceObservationId IS NULL
        ORDER BY m.snapshotDate DESC, m.id DESC
    """)
    List<MarketDemandIndicator> findLatestByOccupationIds(@Param("occupationIds") List<Long> occupationIds);

    @Query("""
        SELECT m FROM MarketDemandIndicator m
        WHERE m.occupation.id IN :occupationIds
          AND NOT EXISTS (
              SELECT newer.id FROM MarketDemandIndicator newer
              WHERE newer.occupation.id = m.occupation.id
                AND newer.region = m.region
                AND (newer.snapshotDate > m.snapshotDate
                     OR (newer.snapshotDate = m.snapshotDate AND newer.id > m.id))
          )
        ORDER BY m.snapshotDate DESC, m.id DESC
    """)
    List<MarketDemandIndicator> findLatestSnapshotsByOccupationIds(
        @Param("occupationIds") List<Long> occupationIds);
}
