package com.cnpm.careerrecommendation.module.profile.service;

import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.module.profile.dto.SavedOccupationResponse;
import com.cnpm.careerrecommendation.module.profile.entity.SavedOccupation;
import com.cnpm.careerrecommendation.module.profile.repository.SavedOccupationRepository;
import com.cnpm.careerrecommendation.repository.OccupationRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class SavedOccupationService {
    private final SavedOccupationRepository saved;
    private final OccupationRepository occupations;
    private final EntityManager entityManager;

    public SavedOccupationService(SavedOccupationRepository saved, OccupationRepository occupations,
                                  EntityManager entityManager) {
        this.saved = saved;
        this.occupations = occupations;
        this.entityManager = entityManager;
    }

    public List<SavedOccupationResponse> list(Long userId) {
        requireUser(userId);
        return saved.findAllOwned(userId).stream().map(this::toResponse).toList();
    }

    @Transactional
    public SavedOccupationResponse save(Long userId, Long occupationId) {
        validateId(occupationId);
        User owner = lockOwner(userId);
        var existing = saved.findOwned(userId, occupationId);
        if (existing.isPresent()) {
            return toResponse(existing.get());
        }
        var occupation = occupations.findById(occupationId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "OCCUPATION_NOT_FOUND", "Không tìm thấy nghề nghiệp."));
        return toResponse(saved.saveAndFlush(new SavedOccupation(owner, occupation)));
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

    private SavedOccupationResponse toResponse(SavedOccupation item) {
        var occupation = item.getOccupation();
        return new SavedOccupationResponse(occupation.getId(), occupation.getCode(),
                occupation.getTitle(), occupation.getIndustry(), item.getCreatedAt());
    }
}
