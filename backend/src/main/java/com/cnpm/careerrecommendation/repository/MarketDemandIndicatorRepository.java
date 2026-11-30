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

    List<MarketDemandIndicator> findByOccupationIdAndRegionOrderBySnapshotDateAsc(Long occupationId, String region);

    Optional<MarketDemandIndicator> findByOccupationIdAndRegionAndSnapshotDate(Long occupationId, String region, LocalDate snapshotDate);

    List<MarketDemandIndicator> findByOccupationIdInAndSnapshotDateIn(Collection<Long> occupationIds, Collection<LocalDate> snapshotDates);

    List<MarketDemandIndicator> findByOccupationIdAndRegionOrderBySnapshotDateDesc(Long occupationId, String region);

    Optional<MarketDemandIndicator> findFirstByOccupationIdOrderBySnapshotDateDesc(Long occupationId);

    Optional<MarketDemandIndicator> findFirstByOccupationIdAndRegionOrderBySnapshotDateDesc(Long occupationId, String region);

    @Query("""
        SELECT m FROM MarketDemandIndicator m
        WHERE m.occupation.id IN :occupationIds
        ORDER BY m.snapshotDate DESC
    """)
    List<MarketDemandIndicator> findLatestByOccupationIds(@Param("occupationIds") List<Long> occupationIds);
}
