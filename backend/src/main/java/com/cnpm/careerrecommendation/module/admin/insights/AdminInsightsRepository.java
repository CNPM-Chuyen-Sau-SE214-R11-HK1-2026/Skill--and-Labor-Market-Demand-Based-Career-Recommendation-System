package com.cnpm.careerrecommendation.module.admin.insights;

import com.cnpm.careerrecommendation.entity.Occupation;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

public interface AdminInsightsRepository extends Repository<Occupation, Long> {
    String NO_SKILLS = "not exists (select x.id from OccupationSkill x where x.occupation.id = o.id)";
    String NO_LMI = "not exists (select x.id from MarketDemandIndicator x where x.occupation.id = o.id)";
    String UNUSED_SKILL = "not exists (select x.id from OccupationSkill x where x.skill.id = s.id)";
    String OCCUPATION_FILTER = " and (:q = '' or locate(lower(:q), lower(o.code)) > 0 or locate(lower(:q), lower(o.title)) > 0)";
    String SKILL_FILTER = " and (:q = '' or locate(lower(:q), lower(s.code)) > 0 or locate(lower(:q), lower(s.name)) > 0)";
    String OCCUPATION_ROW = "select o.id as id, o.code as code, o.title as label from Occupation o where ";

    interface Item { Long getId(); String getCode(); String getLabel(); }
    interface Distribution { String getKey(); String getLabel(); long getCount(); }
    interface Freshness { LocalDate getOldest(); LocalDate getNewest(); long getCount(); }
    interface RecommendationSummary { long getCount(); Double getAverageScore(); }

    @Query("select count(o) from Occupation o where " + NO_SKILLS)
    long countOccupationsWithoutSkills();

    @Query("select count(o) from Occupation o where " + NO_LMI)
    long countOccupationsWithoutLmi();

    @Query("select count(s) from Skill s where " + UNUSED_SKILL)
    long countUnusedSkills();

    @Query(value = OCCUPATION_ROW + NO_SKILLS + OCCUPATION_FILTER + " order by o.code, o.id",
            countQuery = "select count(o) from Occupation o where " + NO_SKILLS + OCCUPATION_FILTER)
    Page<Item> occupationsWithoutSkills(@Param("q") String query, Pageable page);

    @Query(value = OCCUPATION_ROW + NO_LMI + OCCUPATION_FILTER + " order by o.code, o.id",
            countQuery = "select count(o) from Occupation o where " + NO_LMI + OCCUPATION_FILTER)
    Page<Item> occupationsWithoutLmi(@Param("q") String query, Pageable page);

    @Query(value = "select s.id as id, s.code as code, s.name as label from Skill s where "
            + UNUSED_SKILL + SKILL_FILTER + " order by s.code, s.id",
            countQuery = "select count(s) from Skill s where " + UNUSED_SKILL + SKILL_FILTER)
    Page<Item> unusedSkills(@Param("q") String query, Pageable page);

    @Query("""
            select g.code as key, g.name as label, count(o) as count
            from Occupation o left join o.group g
            group by g.code, g.name order by count(o) desc, g.code asc
            """)
    List<Distribution> occupationGroups();

    @Query("""
            select s.skillType as key, s.skillType as label, count(s) as count
            from Skill s group by s.skillType order by count(s) desc, s.skillType asc
            """)
    List<Distribution> skillTypes();

    @Query("select min(m.snapshotDate) as oldest, max(m.snapshotDate) as newest, count(m) as count from MarketDemandIndicator m")
    Freshness freshness();

    @Query("""
            select count(r) as count, avg(r.matchScore) as averageScore
            from RecommendationLog r where r.recommendationDate >= :from and r.recommendationDate < :to
            """)
    RecommendationSummary recommendations(@Param("from") OffsetDateTime from, @Param("to") OffsetDateTime to);

    @Query("""
            select o.code as key, o.title as label, count(r) as count
            from RecommendationLog r join r.occupation o
            where r.recommendationDate >= :from and r.recommendationDate < :to
            group by o.code, o.title order by count(r) desc, o.code
            """)
    List<Distribution> topRecommendations(@Param("from") OffsetDateTime from, @Param("to") OffsetDateTime to, Pageable limit);
}
