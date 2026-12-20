package com.cnpm.careerrecommendation.module.profile.controller;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.module.profile.dto.ProfileEntryRequest;
import com.cnpm.careerrecommendation.module.profile.dto.ProfileEntryResponse;
import com.cnpm.careerrecommendation.module.profile.service.ProfileEntryService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/profile/entries")
@PreAuthorize("hasRole('CANDIDATE')")
public class ProfileEntryController {

    private final ProfileEntryService service;

    public ProfileEntryController(ProfileEntryService service) {
        this.service = service;
    }

    @GetMapping
    public List<ProfileEntryResponse> list(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) String type) {
        return service.list(user.userId(), type);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProfileEntryResponse create(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody ProfileEntryRequest request) {
        return service.create(user.userId(), request);
    }

    @PutMapping("/{entryId}")
    public ProfileEntryResponse update(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long entryId,
            @Valid @RequestBody ProfileEntryRequest request) {
        return service.update(user.userId(), requirePositiveId(entryId), request);
    }

    @DeleteMapping("/{entryId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long entryId) {
        service.delete(user.userId(), requirePositiveId(entryId));
    }

    private Long requirePositiveId(Long id) {
        if (id == null || id <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ENTRY_ID", "entryId phải là số nguyên dương.");
        }
        return id;
    }
}
