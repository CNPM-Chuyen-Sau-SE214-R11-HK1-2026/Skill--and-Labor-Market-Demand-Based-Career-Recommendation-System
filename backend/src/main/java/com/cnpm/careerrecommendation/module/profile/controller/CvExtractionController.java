package com.cnpm.careerrecommendation.module.profile.controller;

import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.module.profile.dto.CvConfirmRequest;
import com.cnpm.careerrecommendation.module.profile.dto.CvConfirmResponse;
import com.cnpm.careerrecommendation.module.profile.dto.CvExtractionResponse;
import com.cnpm.careerrecommendation.module.profile.dto.CvTextExtractRequest;
import com.cnpm.careerrecommendation.module.profile.service.CvExtractionService;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/profile/cv-extract")
@PreAuthorize("hasRole('CANDIDATE')")
public class CvExtractionController {

    private final CvExtractionService service;

    public CvExtractionController(CvExtractionService service) {
        this.service = service;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public CvExtractionResponse extractFromFile(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam("file") MultipartFile file) {
        return service.extractFromFile(user.userId(), file);
    }

    @PostMapping("/text")
    public CvExtractionResponse extractFromText(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody CvTextExtractRequest request) {
        return service.extractFromText(user.userId(), request.text());
    }

    @PostMapping("/confirm")
    public CvConfirmResponse confirm(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody CvConfirmRequest request) {
        return service.confirmSkills(user.userId(), request);
    }
}
