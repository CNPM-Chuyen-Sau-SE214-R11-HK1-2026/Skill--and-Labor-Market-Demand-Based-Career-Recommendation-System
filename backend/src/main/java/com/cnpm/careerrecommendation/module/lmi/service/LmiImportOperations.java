package com.cnpm.careerrecommendation.module.lmi.service;

import com.cnpm.careerrecommendation.common.exception.ApiException;
import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import com.cnpm.careerrecommendation.module.lmi.dto.LmiImportRequest;
import com.cnpm.careerrecommendation.module.lmi.dto.LmiImportResponse;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LmiImportOperations {
    private final JdbcTemplate db;
    private final ObjectMapper mapper;
    private final LmiIngestionService ingestion;

    public LmiImportOperations(JdbcTemplate db, ObjectMapper mapper, LmiIngestionService ingestion) {
        this.db = db;
        this.mapper = mapper;
        this.ingestion = ingestion;
    }

    @Transactional
    public LmiImportResponse execute(UUID key, LmiImportRequest request, AuthenticatedUser actor) {
        try {
            String payload = mapper.writeValueAsString(request);
            // The transaction lock serializes duplicate confirmations, including a lost response retry.
            db.queryForObject("select pg_advisory_xact_lock(hashtextextended(?, 0))",
                    Object.class, "lmi-import:" + actor.userId() + ":" + key);
            var previous = db.queryForList("""
                select payload = cast(? as jsonb) as matches, response::text as response
                from lmi_import_operations where actor_id=? and operation_key=?
                """, payload, actor.userId(), key);
            if (!previous.isEmpty()) {
                if (!Boolean.TRUE.equals(previous.get(0).get("matches"))) {
                    throw new ApiException(HttpStatus.CONFLICT, "LMI_OPERATION_MISMATCH",
                            "Mã thao tác đã được dùng cho dữ liệu khác. Hãy tạo lần nhập mới.");
                }
                return mapper.readValue((String) previous.get(0).get("response"), LmiImportResponse.class);
            }
            LmiImportResponse result = ingestion.importMarketData(request, actor);
            db.update("""
                insert into lmi_import_operations(actor_id, operation_key, payload, response)
                values (?, ?, cast(? as jsonb), cast(? as jsonb))
                """, actor.userId(), key, payload, mapper.writeValueAsString(result));
            return result;
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("Không lưu được kết quả thao tác nhập LMI.", error);
        }
    }
}
