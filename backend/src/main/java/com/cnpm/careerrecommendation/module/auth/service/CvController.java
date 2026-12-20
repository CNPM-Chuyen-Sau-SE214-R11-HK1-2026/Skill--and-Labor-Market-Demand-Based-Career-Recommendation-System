package com.cnpm.careerrecommendation.module.auth.service;

import com.cnpm.careerrecommendation.common.security.AuthenticatedUser;
import org.apache.pdfbox.Loader;
import java.io.IOException;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/profile/cv")
public class CvController {
    private final JdbcTemplate db;
    public CvController(JdbcTemplate db) { this.db=db; }

    @PutMapping(consumes="application/pdf")
    public ResponseEntity<Void> upload(@AuthenticationPrincipal AuthenticatedUser owner,
            jakarta.servlet.http.HttpServletRequest request) throws java.io.IOException {
        int limit=5*1024*1024;
        byte[] data=request.getInputStream().readNBytes(limit+1);
        if(data.length>limit) return ResponseEntity.status(413).build();
        if (data.length < 5 || data[0]!='%' || data[1]!='P' || data[2]!='D' || data[3]!='F' || data[4]!='-')
            return ResponseEntity.badRequest().build();
        try (var document = Loader.loadPDF(data)) {
            if (document.isEncrypted() || document.getNumberOfPages() < 1)
                return ResponseEntity.badRequest().build();
            document.getPage(0);
        } catch (IOException | IllegalArgumentException | IllegalStateException invalidPdf) {
            return ResponseEntity.badRequest().build();
        }
        String name = request.getHeader("X-CV-Name");
        if (name != null) {
            try {
                name = java.net.URLDecoder.decode(name, java.nio.charset.StandardCharsets.UTF_8);
            } catch (IllegalArgumentException invalidName) {
                return ResponseEntity.badRequest().build();
            }
            if (name.isBlank() || name.length() > 255 || name.contains("/") || name.contains("\\")
                    || name.chars().anyMatch(Character::isISOControl)) {
                return ResponseEntity.badRequest().build();
            }
        }
        long uploaded = db.queryForObject("""
            insert into candidate_cv(user_id,pdf,file_name,uploaded_at) values(?,?,?,now())
            on conflict(user_id) do update set pdf=excluded.pdf,
                file_name=excluded.file_name, uploaded_at=excluded.uploaded_at
            returning uploaded_at
            """, java.sql.Timestamp.class, owner.userId(), data, name).getTime();
        return ResponseEntity.noContent().lastModified(uploaded).build();
    }

    private record Cv(byte[] pdf, String name, java.sql.Timestamp uploaded) {}

    @GetMapping
    public ResponseEntity<byte[]> view(@AuthenticationPrincipal AuthenticatedUser owner) {
        var rows = db.query("select pdf,file_name,uploaded_at from candidate_cv where user_id=?",
                (rs, i) -> new Cv(rs.getBytes(1), rs.getString(2), rs.getTimestamp(3)), owner.userId());
        if (rows.isEmpty()) return ResponseEntity.noContent().build();
        Cv cv = rows.get(0);
        var result = ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_PDF)
                .header("Content-Disposition", "inline; filename=cv.pdf");
        if (cv.name() != null) result.header("X-CV-Name",
                java.net.URLEncoder.encode(cv.name(), java.nio.charset.StandardCharsets.UTF_8).replace("+", "%20"));
        if (cv.uploaded() != null) result.lastModified(cv.uploaded().getTime());
        return result.body(cv.pdf());
    }
}
