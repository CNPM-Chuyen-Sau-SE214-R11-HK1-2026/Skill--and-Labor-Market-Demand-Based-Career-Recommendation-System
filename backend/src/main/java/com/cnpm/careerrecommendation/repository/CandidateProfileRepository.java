package com.cnpm.careerrecommendation.repository;

import com.cnpm.careerrecommendation.entity.CandidateProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * Spring Data JPA Repository for {@link CandidateProfile} entity.
 */
@Repository
public interface CandidateProfileRepository extends JpaRepository<CandidateProfile, Long> {

    @Query("SELECT p FROM CandidateProfile p LEFT JOIN FETCH p.targetOccupationIds WHERE p.user.id = :userId")
    Optional<CandidateProfile> findByUserId(@Param("userId") Long userId);

    boolean existsByUserId(Long userId);

    void deleteByUserId(Long userId);
}

