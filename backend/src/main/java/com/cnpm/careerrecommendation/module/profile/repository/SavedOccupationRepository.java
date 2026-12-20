package com.cnpm.careerrecommendation.module.profile.repository;

import com.cnpm.careerrecommendation.module.profile.entity.SavedOccupation;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SavedOccupationRepository extends JpaRepository<SavedOccupation, Long> {
    @Query("""
            SELECT s FROM SavedOccupation s
            JOIN FETCH s.occupation o
            LEFT JOIN FETCH o.group
            WHERE s.user.id = :userId ORDER BY s.createdAt DESC, s.id DESC
            """)
    List<SavedOccupation> findAllOwned(@Param("userId") Long userId);

    @Query("""
            SELECT s FROM SavedOccupation s
            JOIN FETCH s.occupation o
            LEFT JOIN FETCH o.group
            WHERE s.user.id = :userId AND s.occupation.id = :occupationId
            """)
    Optional<SavedOccupation> findOwned(@Param("userId") Long userId,
                                      @Param("occupationId") Long occupationId);
}
