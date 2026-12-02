package com.cnpm.careerrecommendation.module.profile.controller;

import com.cnpm.careerrecommendation.common.dto.ErrorResponse;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.module.profile.dto.SavedOccupationResponse;
import com.cnpm.careerrecommendation.module.profile.service.SavedOccupationService;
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
@RequestMapping("/api/v1/profile/saved-occupations")
@PreAuthorize("hasRole('CANDIDATE')")
public class SavedOccupationController {
    private final SavedOccupationService service;

    public SavedOccupationController(SavedOccupationService service) {
        this.service = service;
    }

    @GetMapping
    public List<SavedOccupationResponse> list(@AuthenticationPrincipal AuthenticatedUser user,
                                             HttpServletRequest request) throws IOException {
        requireNoBody(request);
        return service.list(user.userId());
    }

    @PostMapping("/{occupationId}")
    public SavedOccupationResponse save(@AuthenticationPrincipal AuthenticatedUser user,
                                        @PathVariable Long occupationId,
                                        HttpServletRequest request) throws IOException {
        requireNoBody(request);
        return service.save(user.userId(), occupationId);
    }

    @DeleteMapping("/{occupationId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long occupationId,
                       HttpServletRequest request) throws IOException {
        requireNoBody(request);
        service.delete(user.userId(), occupationId);
    }

    private void requireNoBody(HttpServletRequest request) throws IOException {
        // Read one byte only: this also detects chunked bodies without buffering the payload.
        if (request.getInputStream().read() != -1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SAVED_OCCUPATION_REQUEST",
                    "Endpoint này không nhận request body.");
        }
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<ErrorResponse> invalidId(HttpServletRequest request) {
        return ResponseEntity.badRequest().body(new ErrorResponse(Instant.now(), 400,
                "INVALID_SAVED_OCCUPATION_REQUEST", "occupationId phải là số nguyên dương.",
                request.getRequestURI(), List.of()));
    }
}
