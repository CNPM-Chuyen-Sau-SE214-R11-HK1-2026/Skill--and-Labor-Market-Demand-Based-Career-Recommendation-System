package com.cnpm.careerrecommendation.module.jobs.controller;

import com.cnpm.careerrecommendation.common.dto.ErrorResponse;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.module.jobs.dto.SavedJobResponse;
import com.cnpm.careerrecommendation.module.jobs.service.SavedJobService;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@RequestMapping("/api/v1/profile/saved-jobs")
@PreAuthorize("hasRole('CANDIDATE')")
public class SavedJobController {

    private final SavedJobService savedJobService;

    public SavedJobController(SavedJobService savedJobService) {
        this.savedJobService = savedJobService;
    }

    @GetMapping
    public List<SavedJobResponse> list(
            @AuthenticationPrincipal AuthenticatedUser user,
            HttpServletRequest request) throws IOException {
        requireNoBody(request);
        return savedJobService.list(user.userId());
    }

    @PostMapping("/{jobId}")
    public SavedJobResponse save(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long jobId,
            HttpServletRequest request) throws IOException {
        requireNoBody(request);
        return savedJobService.save(user.userId(), jobId);
    }

    @DeleteMapping("/{jobId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long jobId,
            HttpServletRequest request) throws IOException {
        requireNoBody(request);
        savedJobService.delete(user.userId(), jobId);
    }

    private void requireNoBody(HttpServletRequest request) throws IOException {
        if (request.getInputStream().read() != -1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SAVED_JOB_REQUEST",
                    "Endpoint này không nhận request body.");
        }
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<ErrorResponse> invalidJobId(HttpServletRequest request) {
        return ResponseEntity.badRequest().body(new ErrorResponse(
                Instant.now(), 400, "INVALID_JOB_ID",
                "Mã tin tuyển dụng phải là số nguyên dương.",
                request.getRequestURI(), List.of()));
    }
}
