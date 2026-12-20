package com.cnpm.careerrecommendation.module.profile.service;

import com.cnpm.careerrecommendation.common.entity.User;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.module.profile.dto.ProfileEntryRequest;
import com.cnpm.careerrecommendation.module.profile.dto.ProfileEntryResponse;
import com.cnpm.careerrecommendation.module.profile.entity.CandidateProfileEntry;
import com.cnpm.careerrecommendation.module.profile.repository.CandidateProfileEntryRepository;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ProfileEntryService {

    private static final Set<String> VALID_TYPES = Set.of(
            CandidateProfileEntry.TYPE_EDUCATION,
            CandidateProfileEntry.TYPE_CERTIFICATION,
            CandidateProfileEntry.TYPE_EXPERIENCE,
            CandidateProfileEntry.TYPE_PROJECT,
            CandidateProfileEntry.TYPE_ACHIEVEMENT);

    private final CandidateProfileEntryRepository repository;
    private final EntityManager entityManager;

    public ProfileEntryService(CandidateProfileEntryRepository repository, EntityManager entityManager) {
        this.repository = repository;
        this.entityManager = entityManager;
    }

    public List<ProfileEntryResponse> list(Long userId, String entryType) {
        List<CandidateProfileEntry> entries;
        if (entryType != null && !entryType.isBlank()) {
            String normalized = normalizeType(entryType);
            entries = repository.findByUserIdAndEntryTypeOrderByStartDateDescIdDesc(userId, normalized);
        } else {
            entries = repository.findByUserIdOrderByStartDateDescIdDesc(userId);
        }
        return entries.stream().map(this::toResponse).toList();
    }

    @Transactional
    public ProfileEntryResponse create(Long userId, ProfileEntryRequest request) {
        validateRequest(request);
        User owner = entityManager.getReference(User.class, userId);
        CandidateProfileEntry entry = new CandidateProfileEntry(
                owner,
                normalizeType(request.entryType()),
                request.title().trim());
        applyFields(entry, request);
        return toResponse(repository.saveAndFlush(entry));
    }

    @Transactional
    public ProfileEntryResponse update(Long userId, Long entryId, ProfileEntryRequest request) {
        validateRequest(request);
        CandidateProfileEntry entry = repository.findByIdAndUserId(entryId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROFILE_ENTRY_NOT_FOUND",
                        "Không tìm thấy mục hồ sơ hoặc bạn không có quyền truy cập."));
        entry.setEntryType(normalizeType(request.entryType()));
        entry.setTitle(request.title().trim());
        applyFields(entry, request);
        return toResponse(repository.saveAndFlush(entry));
    }

    @Transactional
    public void delete(Long userId, Long entryId) {
        CandidateProfileEntry entry = repository.findByIdAndUserId(entryId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROFILE_ENTRY_NOT_FOUND",
                        "Không tìm thấy mục hồ sơ hoặc bạn không có quyền truy cập."));
        repository.delete(entry);
    }

    private void applyFields(CandidateProfileEntry entry, ProfileEntryRequest request) {
        boolean isCurrent = Boolean.TRUE.equals(request.current());
        entry.setOrganization(blankToNull(request.organization()));
        entry.setLocation(blankToNull(request.location()));
        entry.setStartDate(request.startDate());
        entry.setEndDate(isCurrent ? null : request.endDate());
        entry.setCurrent(isCurrent);
        entry.setDescription(blankToNull(request.description()));
        entry.setCredentialUrl(blankToNull(request.credentialUrl()));
    }

    private void validateRequest(ProfileEntryRequest request) {
        if (request == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ENTRY", "Dữ liệu mục hồ sơ không hợp lệ.");
        }
        normalizeType(request.entryType());
        if (request.title() == null || request.title().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ENTRY", "Tiêu đề là bắt buộc.");
        }
        boolean isCurrent = Boolean.TRUE.equals(request.current());
        if (!isCurrent && request.startDate() != null && request.endDate() != null
                && request.endDate().isBefore(request.startDate())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE_RANGE",
                    "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.");
        }
    }

    private String normalizeType(String type) {
        if (type == null || type.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ENTRY_TYPE", "Loại mục hồ sơ không hợp lệ.");
        }
        String normalized = type.trim().toUpperCase();
        if (!VALID_TYPES.contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ENTRY_TYPE",
                    "entryType phải là EDUCATION, CERTIFICATION, EXPERIENCE, PROJECT hoặc ACHIEVEMENT.");
        }
        return normalized;
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private ProfileEntryResponse toResponse(CandidateProfileEntry entry) {
        return new ProfileEntryResponse(
                entry.getId(),
                entry.getEntryType(),
                entry.getTitle(),
                entry.getOrganization(),
                entry.getLocation(),
                entry.getStartDate(),
                entry.getEndDate(),
                entry.isCurrent(),
                entry.getDescription(),
                entry.getCredentialUrl(),
                entry.getCreatedAt() == null ? null : entry.getCreatedAt().toInstant(),
                entry.getUpdatedAt() == null ? null : entry.getUpdatedAt().toInstant());
    }
}
