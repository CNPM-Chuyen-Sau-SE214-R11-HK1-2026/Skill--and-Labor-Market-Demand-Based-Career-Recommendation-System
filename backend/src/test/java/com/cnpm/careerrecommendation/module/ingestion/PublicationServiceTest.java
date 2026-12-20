package com.cnpm.careerrecommendation.module.ingestion;

import com.cnpm.careerrecommendation.common.entity.Role;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.module.admin.audit.AdminAuditService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

class PublicationServiceTest {
    private final JdbcTemplate db = mock(JdbcTemplate.class);
    private final AdminAuditService audit = mock(AdminAuditService.class);

    @Test
    void disabledPublicationDoesNotAccessBusinessData() {
        var publication = new PublicationService(db, new ObjectMapper(), audit, false, false, "");
        var actor = new AuthenticatedUser(1L, "phase2@example.test", Role.ROLE_ADMIN);
        assertThatThrownBy(() -> publication.publish(List.of(1L), "0".repeat(64), "kiểm thử công tắc", actor))
                .isInstanceOf(ApiException.class).hasMessageContaining("đang tắt");
        verifyNoInteractions(db, audit);
    }

    @Test
    void rejectsDuplicateIdsBeforeReadingTargets() {
        var publication = new PublicationService(db, new ObjectMapper(), audit, true, false, "");
        assertThatThrownBy(() -> publication.preview(List.of(7L, 7L))).isInstanceOf(ApiException.class);
        verifyNoInteractions(db, audit);
    }
}
