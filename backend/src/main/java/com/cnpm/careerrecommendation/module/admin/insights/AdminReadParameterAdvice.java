package com.cnpm.careerrecommendation.module.admin.insights;

import com.cnpm.careerrecommendation.common.dto.ErrorResponse;
import com.cnpm.careerrecommendation.module.lmi.controller.AdminLmiRecordsController;
import com.cnpm.careerrecommendation.module.admin.audit.AdminAuditController;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.List;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice(assignableTypes = {
        AdminLmiRecordsController.class, AdminInsightsController.class, AdminAuditController.class
})
@Order(Ordered.HIGHEST_PRECEDENCE)
public class AdminReadParameterAdvice {
    @ExceptionHandler({MethodArgumentTypeMismatchException.class, MissingServletRequestParameterException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ErrorResponse invalidParameter(HttpServletRequest request) {
        return new ErrorResponse(Instant.now(), 400, "INVALID_ADMIN_FILTER",
                "Tham số lọc bị thiếu hoặc sai định dạng.", request.getRequestURI(), List.of());
    }
}
