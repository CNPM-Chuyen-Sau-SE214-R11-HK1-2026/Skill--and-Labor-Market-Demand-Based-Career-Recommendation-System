package com.cnpm.careerrecommendation.module.jobs.service;

import com.cnpm.careerrecommendation.common.entity.JobPostingEntity;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.policy.JobVisibilityPolicy;
import com.cnpm.careerrecommendation.common.repository.JobPostingRepository;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.UserSkill;
import com.cnpm.careerrecommendation.module.jobs.dto.JobRecommendationListResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.JobRecommendationResponse;
import com.cnpm.careerrecommendation.module.jobs.dto.JobRecommendationStatus;
import com.cnpm.careerrecommendation.module.jobs.entity.JobPostingSkill;
import com.cnpm.careerrecommendation.module.jobs.repository.JobPostingSkillRepository;
import com.cnpm.careerrecommendation.module.profile.repository.SavedOccupationRepository;
import com.cnpm.careerrecommendation.repository.CandidateProfileRepository;
import com.cnpm.careerrecommendation.repository.UserSkillRepository;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Orchestrates personalized job recommendations (UC-23).
 *
 * <p>Query profile &amp; scale note (RC-05): uses a bounded 5-query read path with zero N+1 queries:
 * {@code findPubliclyEligibleJobs} ({@code JOIN FETCH} company &amp; occupation), {@code findByUserId}
 * ({@code @EntityGraph} skill &amp; category), {@code CandidateProfileRepository.findByUserId},
 * {@code SavedOccupationRepository.findAllOwned}, and batched {@code findByJobPostingIdInWithSkill}.
 * At current project scale, all publicly eligible postings are scored in memory before applying
 * {@code limit} so Top-K ranking stays exact; large-scale pre-filtering/indexing is deferred to a
 * separate task without truncating candidates prior to scoring.
 */
@Service
@Transactional(readOnly = true)
public class JobRecommendationService {

    private final JobPostingRepository jobPostingRepository;
    private final JobPostingSkillRepository jobPostingSkillRepository;
    private final UserSkillRepository userSkillRepository;
    private final CandidateProfileRepository candidateProfileRepository;
    private final SavedOccupationRepository savedOccupationRepository;
    private final JobVisibilityPolicy visibilityPolicy;
    private final JobRecommendationEngine engine;

    public JobRecommendationService(JobPostingRepository jobPostingRepository,
                                    JobPostingSkillRepository jobPostingSkillRepository,
                                    UserSkillRepository userSkillRepository,
                                    CandidateProfileRepository candidateProfileRepository,
                                    SavedOccupationRepository savedOccupationRepository,
                                    JobVisibilityPolicy visibilityPolicy,
                                    JobRecommendationEngine engine) {
        this.jobPostingRepository = jobPostingRepository;
        this.jobPostingSkillRepository = jobPostingSkillRepository;
        this.userSkillRepository = userSkillRepository;
        this.candidateProfileRepository = candidateProfileRepository;
        this.savedOccupationRepository = savedOccupationRepository;
        this.visibilityPolicy = visibilityPolicy;
        this.engine = engine;
    }

    public JobRecommendationListResponse recommendJobs(Long userId, int limit, Long targetOccupationId) {
        if (userId == null || userId <= 0) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Thông tin xác thực không hợp lệ.");
        }
        if (limit < 1 || limit > 50) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LIMIT",
                    "Tham số limit phải nằm trong khoảng từ 1 đến 50.");
        }
        if (targetOccupationId != null && targetOccupationId <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_JOB_FILTER",
                    "targetOccupationId phải là số nguyên dương.");
        }

        List<JobPostingEntity> eligibleJobs = jobPostingRepository.findPubliclyEligibleJobs(visibilityPolicy.today());
        if (eligibleJobs.isEmpty()) {
            return new JobRecommendationListResponse(
                    JobRecommendationStatus.NO_ACTIVE_JOBS,
                    "Hiện chưa có tin tuyển dụng đang hoạt động để gợi ý.",
                    List.of());
        }

        List<UserSkill> userSkills = userSkillRepository.findByUserId(userId);
        CandidateProfile profile = candidateProfileRepository.findByUserId(userId).orElse(null);
        Set<Long> savedOccupationIds = savedOccupationRepository.findAllOwned(userId).stream()
                .map(saved -> saved.getOccupation().getId())
                .collect(Collectors.toSet());

        if (!engine.hasUsableProfile(userSkills, profile, targetOccupationId, savedOccupationIds)) {
            return new JobRecommendationListResponse(
                    JobRecommendationStatus.INSUFFICIENT_PROFILE,
                    "Hãy bổ sung kỹ năng, nghề quan tâm hoặc nguyện vọng cụ thể trong hồ sơ để nhận gợi ý việc làm phù hợp.",
                    List.of());
        }

        List<Long> jobIds = eligibleJobs.stream().map(JobPostingEntity::getId).toList();
        Map<Long, List<JobPostingSkill>> skillsByJobId =
                jobPostingSkillRepository.findByJobPostingIdInWithSkill(jobIds).stream()
                        .collect(Collectors.groupingBy(jps -> jps.getJobPosting().getId()));

        List<JobRecommendationResponse> items = engine.rankJobs(
                eligibleJobs, skillsByJobId, userSkills, profile, targetOccupationId, savedOccupationIds, limit);

        if (items.isEmpty()) {
            return new JobRecommendationListResponse(
                    JobRecommendationStatus.NO_MATCH,
                    "Chưa tìm thấy tin tuyển dụng phù hợp với dữ liệu hồ sơ hiện tại. Hãy thử cập nhật kỹ năng hoặc nguyện vọng.",
                    List.of());
        }

        return new JobRecommendationListResponse(
                JobRecommendationStatus.SUCCESS,
                "Tìm thấy " + items.size() + " tin tuyển dụng có căn cứ phù hợp với hồ sơ của bạn.",
                items);
    }
}
