package com.cnpm.careerrecommendation.module.profile.service;

import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.module.lmi.service.MarketDemandSelectionPolicy;
import com.cnpm.careerrecommendation.module.profile.dto.SavedOccupationResponse;
import com.cnpm.careerrecommendation.module.profile.entity.SavedOccupation;
import com.cnpm.careerrecommendation.module.profile.repository.SavedOccupationRepository;
import com.cnpm.careerrecommendation.repository.CandidateProfileRepository;
import com.cnpm.careerrecommendation.repository.MarketDemandIndicatorRepository;
import com.cnpm.careerrecommendation.repository.OccupationRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class SavedOccupationService {
    private final SavedOccupationRepository saved;
    private final OccupationRepository occupations;
    private final EntityManager entityManager;
    private final MarketDemandIndicatorRepository indicators;
    private final CandidateProfileRepository profiles;
    private final MarketDemandSelectionPolicy marketDemandSelectionPolicy;

    public SavedOccupationService(SavedOccupationRepository saved, OccupationRepository occupations,
                                  EntityManager entityManager, MarketDemandIndicatorRepository indicators,
                                  CandidateProfileRepository profiles,
                                  MarketDemandSelectionPolicy marketDemandSelectionPolicy) {
        this.saved = saved;
        this.occupations = occupations;
        this.entityManager = entityManager;
        this.indicators = indicators;
        this.profiles = profiles;
        this.marketDemandSelectionPolicy = marketDemandSelectionPolicy;
    }

    public List<SavedOccupationResponse> list(Long userId) {
        requireUser(userId);
        var items = saved.findAllOwned(userId);
        if (items.isEmpty()) return List.of();
        CandidateProfile profile = profiles.findByUserId(userId).orElse(null);
        var selected = selectIndicators(profile, items.stream().map(item -> item.getOccupation().getId()).toList());
        return items.stream()
                .map(item -> toResponse(item, selected.get(item.getOccupation().getId())))
                .toList();
    }

    @Transactional
    public SavedOccupationResponse save(Long userId, Long occupationId) {
        validateId(occupationId);
        User owner = lockOwner(userId);
        var existing = saved.findOwned(userId, occupationId);
        if (existing.isPresent()) {
            CandidateProfile profile = profiles.findByUserId(userId).orElse(null);
            return toResponse(existing.get(), selectIndicators(profile, List.of(occupationId)).get(occupationId));
        }
        var occupation = occupations.findById(occupationId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "OCCUPATION_NOT_FOUND", "Không tìm thấy nghề nghiệp."));
        SavedOccupation item = saved.saveAndFlush(new SavedOccupation(owner, occupation));
        CandidateProfile profile = profiles.findByUserId(userId).orElse(null);
        return toResponse(item, selectIndicators(profile, List.of(occupationId)).get(occupationId));
    }

    @Transactional
    public void delete(Long userId, Long occupationId) {
        validateId(occupationId);
        lockOwner(userId);
        saved.delete(saved.findOwned(userId, occupationId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "SAVED_OCCUPATION_NOT_FOUND",
                        "Không tìm thấy nghề đã lưu của ứng viên.")));
    }

    private User lockOwner(Long userId) {
        requireUser(userId);
        // Serialize this account's writes, including concurrent first saves.
        User user = entityManager.find(User.class, userId, LockModeType.PESSIMISTIC_WRITE);
        if (user == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Tài khoản không còn tồn tại.");
        }
        return user;
    }

    private void requireUser(Long userId) {
        if (userId == null || userId <= 0) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Thông tin xác thực không hợp lệ.");
        }
    }

    private void validateId(Long occupationId) {
        if (occupationId == null || occupationId <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SAVED_OCCUPATION_REQUEST",
                    "occupationId phải là số nguyên dương.");
        }
    }

    private Map<Long, MarketDemandIndicator> selectIndicators(
            CandidateProfile profile, List<Long> occupationIds) {
        Map<Long, List<MarketDemandIndicator>> byOccupation =
                indicators.findLatestSnapshotsByOccupationIds(occupationIds).stream()
                        .collect(Collectors.groupingBy(
                                indicator -> indicator.getOccupation().getId(),
                                LinkedHashMap::new,
                                Collectors.toList()));
        Map<Long, MarketDemandIndicator> selected = new HashMap<>();
        for (var entry : byOccupation.entrySet()) {
            MarketDemandIndicator chosen =
                    marketDemandSelectionPolicy.select(profile, entry.getValue());
            if (chosen != null) {
                selected.put(entry.getKey(), chosen);
            }
        }
        return selected;
    }

    private SavedOccupationResponse toResponse(SavedOccupation item, MarketDemandIndicator indicator) {
        var occupation = item.getOccupation();
        String groupName = occupation.getGroup() == null ? null : occupation.getGroup().getName();
        return new SavedOccupationResponse(occupation.getId(), occupation.getCode(),
                occupation.getTitle(), occupation.getIndustry(), item.getCreatedAt(),
                indicator == null ? null : indicator.getDemandScore(),
                groupName, indicator == null ? null : indicator.getRegion());
    }
}
