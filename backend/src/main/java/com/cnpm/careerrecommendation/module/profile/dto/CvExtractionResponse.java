package com.cnpm.careerrecommendation.module.profile.dto;

import java.util.List;

public record CvExtractionResponse(
        String sourceType,
        String fileName,
        int extractedCharCount,
        List<ExtractedSkillSuggestion> matchedSkills,
        List<String> unmatchedTerms,
        String privacyNotice) {

    public record ExtractedSkillSuggestion(
            Long skillId,
            String skillCode,
            String skillName,
            String categoryName,
            String matchedText,
            boolean alreadyAdded,
            String suggestedProficiency) {
    }
}
