package com.cnpm.careerrecommendation.module.profile.service;

import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import com.cnpm.careerrecommendation.module.profile.dto.SavedOccupationResponse;
import com.cnpm.careerrecommendation.module.profile.entity.SavedOccupation;
import com.cnpm.careerrecommendation.module.profile.repository.SavedOccupationRepository;
import com.cnpm.careerrecommendation.repository.MarketDemandIndicatorRepository;
import com.cnpm.careerrecommendation.repository.OccupationRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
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

    public SavedOccupationService(SavedOccupationRepository saved, OccupationRepository occupations,
                                  EntityManager entityManager, MarketDemandIndicatorRepository indicators) {
        this.saved = saved;
        this.occupations = occupations;
        this.entityManager = entityManager;
        this.indicators = indicators;
    }

    public List<SavedOccupationResponse> list(Long userId) {
        requireUser(userId);
        var items = saved.findAllOwned(userId);
        if (items.isEmpty()) return List.of();
        var latest = latestIndicators(items.stream().map(item -> item.getOccupation().getId()).toList());
        return items.stream()
                .map(item -> toResponse(item, latest.get(item.getOccupation().getId())))
                .toList();
    }

    @Transactional
    public SavedOccupationResponse save(Long userId, Long occupationId) {
        validateId(occupationId);
        User owner = lockOwner(userId);
        var existing = saved.findOwned(userId, occupationId);
        if (existing.isPresent()) {
            return toResponse(existing.get(), latestIndicators(List.of(occupationId)).get(occupationId));
        }
        var occupation = occupations.findById(occupationId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "OCCUPATION_NOT_FOUND", "Không tìm thấy nghề nghiệp."));
        SavedOccupation item = saved.saveAndFlush(new SavedOccupation(owner, occupation));
        return toResponse(item, latestIndicators(List.of(occupationId)).get(occupationId));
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

    private Map<Long, MarketDemandIndicator> latestIndicators(List<Long> occupationIds) {
        Map<Long, MarketDemandIndicator> latest = new HashMap<>();
        for (var indicator : indicators.findLatestSnapshotsByOccupationIds(occupationIds)) {
            if (indicator.isSampled()) continue;
            // The query returns snapshots newest first, breaking date ties by descending ID.
            latest.putIfAbsent(indicator.getOccupation().getId(), indicator);
        }
        return latest;
    }

    private SavedOccupationResponse toResponse(SavedOccupation item, MarketDemandIndicator indicator) {
        var occupation = item.getOccupation();
        return new SavedOccupationResponse(occupation.getId(), occupation.getCode(),
                occupation.getTitle(), occupation.getIndustry(), item.getCreatedAt(),
                indicator == null ? null : indicator.getDemandScore());
    }
}
