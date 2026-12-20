package com.cnpm.careerrecommendation.module.lmi.service;

import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.module.lmi.dto.AdminLmiRecord;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

public interface AdminLmiReadRepository extends Repository<MarketDemandIndicator, Long> {
    String ROW = """
            select new com.cnpm.careerrecommendation.module.lmi.dto.AdminLmiRecord(
                m.id, o.id, o.code, o.title, m.region, m.snapshotDate, m.demandScore,
                m.openJobPostingsCount, m.growthRatePct, m.competitiveIndex, m.updatedAt, m.dataOrigin, m.sampleWindowDays)
            from MarketDemandIndicator m join m.occupation o
            """;
    String FILTER = """
            where (:query = '' or locate(lower(:query), lower(o.code)) > 0 or locate(lower(:query), lower(o.title)) > 0)
              and (:region = '' or m.region = :region)
              and (cast(:snapshot as LocalDate) is null or m.snapshotDate = :snapshot)
            """;

    @Query(value = ROW + FILTER + "order by m.snapshotDate desc, m.id desc",
            countQuery = "select count(m) from MarketDemandIndicator m join m.occupation o " + FILTER)
    Page<AdminLmiRecord> search(@Param("query") String query, @Param("region") String region,
            @Param("snapshot") LocalDate snapshot, Pageable pageable);

    @Query(ROW + """
            where m.region = :region and m.snapshotDate = :snapshot
            order by m.demandScore desc, o.code asc, m.id asc
            """)
    List<AdminLmiRecord> ranking(@Param("region") String region, @Param("snapshot") LocalDate snapshot, Pageable limit);

    @Query("select distinct m.region from MarketDemandIndicator m order by m.region")
    List<String> regions();
}
