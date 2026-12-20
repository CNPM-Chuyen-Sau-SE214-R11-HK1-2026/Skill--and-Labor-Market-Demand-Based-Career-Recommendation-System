package com.cnpm.careerrecommendation.module.ingestion;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
class TechJobsProvider implements SyncProvider {
    private static final Map<String, String> REGIONS = Map.of("hcm", "HCMC", "hanoi", "HANOI", "da-nang", "DANANG");
    private static final String ENDPOINT = "https://techjobs.vn/api/v1/jobs";
    private final ProviderHttp http;
    private final ObjectMapper json;
    private final boolean enabled;
    private final int priority;
    private final String token;
    private final String query;
    private final String city;
    private final long occupationId;
    private final int referenceCount;

    TechJobsProvider(ProviderHttp http, ObjectMapper json,
                     @Value("${CAREERREC_TECHJOBS_ENABLED:false}") boolean enabled,
                     @Value("${CAREERREC_TECHJOBS_PRIORITY:20}") int priority,
                     @Value("${TECHJOBS_API_KEY:}") String token,
                     @Value("${CAREERREC_TECHJOBS_QUERY:}") String query,
                     @Value("${CAREERREC_TECHJOBS_CITY:}") String city,
                     @Value("${CAREERREC_TECHJOBS_OCCUPATION_ID:0}") long occupationId,
                     @Value("${CAREERREC_TECHJOBS_REFERENCE_COUNT:0}") int referenceCount) {
        this.http = http;
        this.json = json;
        this.enabled = enabled;
        this.priority = priority;
        this.token = token;
        this.query = query.strip();
        this.city = city;
        this.occupationId = occupationId;
        this.referenceCount = referenceCount;
    }

    public String name() { return "TECHJOBS"; }
    public boolean enabled() { return enabled; }
    public int priority() { return priority; }

    public List<Observation> collect() throws Exception {
        if (query.isBlank() || query.length() > 200 || !REGIONS.containsKey(city) || occupationId <= 0)
            throw new IOException("Cần cấu hình truy vấn, thành phố và ID nghề đã đối chiếu");
        int limit = token.isBlank() ? 10 : 50;
        int maxPages = token.isBlank() ? 3 : 10;
        URI scope = URI.create(ENDPOINT + "?q=" + URLEncoder.encode(query, StandardCharsets.UTF_8) + "&city=" + city);
        var ids = new HashSet<Long>();
        int expected = -1;
        for (int page = 1; page <= maxPages; page++) {
            JsonNode response = json.readTree(http.get(URI.create(scope + "&limit=" + limit + "&page=" + page), token, 1024 * 1024));
            Feed feed = parse(response, limit);
            if (expected < 0) expected = feed.total();
            if (expected != feed.total() || expected > maxPages * limit)
                throw new IOException("Phạm vi kết quả thay đổi hoặc vượt giới hạn thu thập");
            for (long id : feed.ids())
                if (!ids.add(id)) throw new IOException("Phân trang có mã tin trùng, cần thu thập lại");
            if (ids.size() == expected) break;
            if (ids.size() > expected || feed.ids().size() < limit)
                throw new IOException("Danh sách tin không đầy đủ");
        }
        if (ids.isEmpty() || ids.size() != expected)
            throw new IOException("Phản hồi rỗng hoặc thiếu; giữ kết quả đã duyệt");
        LocalDate date = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        var payload = new java.util.HashMap<String, Object>(Map.of(
                "openJobPostingsCount", ids.size(), "coverage", "Tin IT đang mở trong phạm vi truy vấn TechJobs.vn",
                "query", query, "city", city, "sampled", true));
        payload.put("demandScore", SampleMetrics.score(ids.size(), referenceCount));
        payload.put("referenceCount", referenceCount > 0 ? referenceCount : null);
        payload.put("growthRatePct", null);
        payload.put("competitiveIndex", null);
        return List.of(new Observation("SAMPLED_LMI", scope, occupationId + ":" + city + ":" + referenceCount + ":" + query,
                date.toString(), date, REGIONS.get(city), occupationId, payload));
    }

    record Feed(int total, List<Long> ids) {}
    static Feed parse(JsonNode root, int limit) throws IOException {
        if (!root.isObject() || root.hasNonNull("notice") || !root.path("jobs").isArray()
                || !root.path("total").isIntegralNumber() || !root.path("total").canConvertToInt())
            throw new IOException("Phản hồi TechJobs sai cấu trúc hoặc giới hạn truy cập");
        int total = root.get("total").intValue();
        if (total < 0 || root.get("jobs").size() > Math.min(total, limit))
            throw new IOException("Số tin TechJobs không hợp lệ");
        var ids = new java.util.ArrayList<Long>();
        for (JsonNode job : root.get("jobs")) {
            if (!job.path("id").isIntegralNumber() || !job.path("id").canConvertToLong()
                    || job.path("id").longValue() <= 0 || !job.path("title").isTextual()
                    || job.path("title").textValue().isBlank())
                throw new IOException("Thiếu mã hoặc tên tin TechJobs");
            ids.add(job.path("id").longValue());
        }
        return new Feed(total, ids);
    }
}
