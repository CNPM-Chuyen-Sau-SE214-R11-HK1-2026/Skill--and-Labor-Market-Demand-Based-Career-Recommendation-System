package com.cnpm.careerrecommendation.module.profile.repository;

import com.cnpm.careerrecommendation.module.profile.entity.CandidateProfileEntry;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CandidateProfileEntryRepository extends JpaRepository<CandidateProfileEntry, Long> {
    List<CandidateProfileEntry> findByUserIdOrderByStartDateDescIdDesc(Long userId);
    List<CandidateProfileEntry> findByUserIdAndEntryTypeOrderByStartDateDescIdDesc(Long userId, String entryType);
    Optional<CandidateProfileEntry> findByIdAndUserId(Long id, Long userId);
}
