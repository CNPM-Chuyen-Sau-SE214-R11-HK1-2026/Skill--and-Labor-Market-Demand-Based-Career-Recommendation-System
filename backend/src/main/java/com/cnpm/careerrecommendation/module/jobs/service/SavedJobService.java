package com.cnpm.careerrecommendation.module.jobs.service;

import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.policy.JobVisibilityPolicy;
import com.cnpm.careerrecommendation.module.jobs.dto.SavedJobResponse;
import com.cnpm.careerrecommendation.module.jobs.entity.SavedJob;
import com.cnpm.careerrecommendation.module.jobs.repository.JobDiscoveryRepository;
import com.cnpm.careerrecommendation.module.jobs.repository.SavedJobRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class SavedJobService {

    private final SavedJobRepository savedJobRepository;
    private final JobDiscoveryRepository discoveryRepository;
    private final JobVisibilityPolicy visibilityPolicy;
    private final EntityManager entityManager;

    public SavedJobService(SavedJobRepository savedJobRepository,
                           JobDiscoveryRepository discoveryRepository,
                           JobVisibilityPolicy visibilityPolicy,
                           EntityManager entityManager) {
        this.savedJobRepository = savedJobRepository;
        this.discoveryRepository = discoveryRepository;
        this.visibilityPolicy = visibilityPolicy;
        this.entityManager = entityManager;
    }

    public List<SavedJobResponse> list(Long userId) {
        requireUser(userId);
        LocalDate today = visibilityPolicy.today();
        return savedJobRepository.findAllOwned(userId).stream()
                .map(saved -> toResponse(saved, today))
                .toList();
    }

    @Transactional
    public SavedJobResponse save(Long userId, Long jobId) {
        validateJobId(jobId);
        User owner = lockOwner(userId);
        LocalDate today = visibilityPolicy.today();

        JobPostingEntity job = discoveryRepository.findByIdWithDetails(jobId)
                .filter(candidate -> visibilityPolicy.isPubliclyEligible(candidate, today))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "JOB_NOT_AVAILABLE",
                        "Tin tuyển dụng không tồn tại hoặc không còn khả dụng."));

        var existing = savedJobRepository.findOwned(userId, jobId);
        if (existing.isPresent()) {
            return SavedJobResponse.available(job, existing.get().getCreatedAt());
        }

        SavedJob saved = savedJobRepository.saveAndFlush(new SavedJob(owner, job));
        return SavedJobResponse.available(job, saved.getCreatedAt());
    }

    /**
     * Idempotent unsave (BR-UC24-03, Mandatory Correction #3):
     * removes only the caller's bookmark row and returns silently even if absent,
     * repeated, or referencing an expired/hidden/closed job posting.
     */
    @Transactional
    public void delete(Long userId, Long jobId) {
        validateJobId(jobId);
        lockOwner(userId);
        savedJobRepository.findOwned(userId, jobId).ifPresent(savedJobRepository::delete);
    }

    private SavedJobResponse toResponse(SavedJob saved, LocalDate today) {
        JobPostingEntity job = saved.getJobPosting();
        if (visibilityPolicy.isPubliclyEligible(job, today)) {
            return SavedJobResponse.available(job, saved.getCreatedAt());
        }
        return SavedJobResponse.redacted(job.getId(), saved.getCreatedAt());
    }

    private User lockOwner(Long userId) {
        requireUser(userId);
        // Serialize this account's writes to prevent duplicate rows on concurrent first saves.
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

    private void validateJobId(Long jobId) {
        if (jobId == null || jobId <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_JOB_ID",
                    "Mã tin tuyển dụng phải là số nguyên dương.");
        }
    }
}
