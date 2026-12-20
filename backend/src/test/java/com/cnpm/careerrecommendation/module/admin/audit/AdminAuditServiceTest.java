package com.cnpm.careerrecommendation.module.admin.audit;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import java.time.Instant;
import java.util.List;
import com.cnpm.careerrecommendation.common.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

@ExtendWith(MockitoExtension.class)
class AdminAuditServiceTest {
    @Mock AdminAuditRepository repository;
    @Test void recordFlushesSanitizedServerEventAndPropagatesFailure() {
        AdminAuditService service=new AdminAuditService(repository);
        when(repository.saveAndFlush(any())).thenAnswer(inv->inv.getArgument(0));
        service.record(3L," admin@example.test\n","USER_STATUS_CHANGED","USER",7L,"changed\tstatus");
        var captor=org.mockito.ArgumentCaptor.forClass(AdminAuditEvent.class);
        verify(repository).saveAndFlush(captor.capture());
        org.junit.jupiter.api.Assertions.assertEquals("admin@example.test",captor.getValue().getActorLabel());
        org.junit.jupiter.api.Assertions.assertEquals("changed status",captor.getValue().getSummary());
        org.mockito.Mockito.doThrow(new IllegalStateException("db failure")).when(repository).saveAndFlush(any());
        assertThrows(IllegalStateException.class,()->service.record(3L,"admin","ACTION","USER",7,"summary"));
    }
    @Test void searchIsNewestFirstAndRejectsInvalidRangeOrPagination() {
        AdminAuditService service=new AdminAuditService(repository);
        when(repository.search(any(),any(),any(),any(),any(),any(),any(),any())).thenReturn(new PageImpl<>(List.of(),PageRequest.of(0,10),0));
        service.search(null,null," OCCUPATION_SKILL "," 8:9 ",null,null,"SUCCESS",0,10);
        verify(repository).search(null,null,"OCCUPATION_SKILL","8:9",null,null,"SUCCESS",PageRequest.of(0,10,org.springframework.data.domain.Sort.by(
                org.springframework.data.domain.Sort.Order.desc("occurredAt"),org.springframework.data.domain.Sort.Order.desc("id"))));
        assertThrows(ApiException.class,()->service.search(null,null,null,null,Instant.EPOCH,Instant.EPOCH,"SUCCESS",0,10));
        assertThrows(ApiException.class,()->service.search(null,null,null,null,null,null,"FAILURE",0,10));
        assertThrows(ApiException.class,()->service.search(null,null,null,null,null,null,null,0,101));
        assertThrows(ApiException.class,()->service.search(null,null,null,"x".repeat(81),null,null,null,0,20));
    }
}
