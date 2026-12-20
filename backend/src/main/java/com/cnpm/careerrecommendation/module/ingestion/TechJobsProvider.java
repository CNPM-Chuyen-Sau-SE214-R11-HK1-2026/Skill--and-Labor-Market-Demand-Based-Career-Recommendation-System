package com.cnpm.careerrecommendation.module.ingestion;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.Instant;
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
    private final int windowDays;
    private final List<String> titleAliases;
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    TechJobsProvider(ProviderHttp http, ObjectMapper json,
                     @Value("${CAREERREC_TECHJOBS_ENABLED:false}") boolean enabled,
                     @Value("${CAREERREC_TECHJOBS_PRIORITY:20}") int priority,
                     @Value("${TECHJOBS_API_KEY:}") String token,
                     @Value("${CAREERREC_TECHJOBS_QUERY:}") String query,
                     @Value("${CAREERREC_TECHJOBS_CITY:}") String city,
                     @Value("${CAREERREC_TECHJOBS_OCCUPATION_ID:0}") long occupationId,
                     @Value("${CAREERREC_TECHJOBS_REFERENCE_COUNT:0}") int referenceCount,
                     @Value("${CAREERREC_TECHJOBS_WINDOW_DAYS:7}") int windowDays,
                     @Value("${CAREERREC_TECHJOBS_TITLE_ALIASES:}") String titleAliases) {
        this.http = http;
        this.json = json;
        this.enabled = enabled;
        this.priority = priority;
        this.token = token;
        this.query = query.strip();
        this.city = city;
        this.occupationId = occupationId;
        this.referenceCount = referenceCount;
        this.windowDays = windowDays;
        this.titleAliases = java.util.Arrays.stream(titleAliases.split("\\|")).map(TechJobsProvider::normalize)
                .filter(alias -> !alias.isBlank()).distinct().sorted().toList();
    }

    public String name() { return "TECHJOBS"; }
    public boolean enabled() { return enabled; }
    public int priority() { return priority; }

    public List<Observation> collect() throws Exception {
        if (query.isBlank() || query.length() > 200 || !REGIONS.containsKey(city) || occupationId <= 0
                || windowDays < 1 || windowDays > 90 || titleAliases.isEmpty() || titleAliases.size() > 20
                || titleAliases.stream().anyMatch(alias -> alias.length() > 120))
            throw new IOException("Cần cấu hình truy vấn, thành phố, cửa sổ ngày, ID nghề và tên chức danh đã đối chiếu");
        int limit = token.isBlank() ? 10 : 50;
        int maxPages = token.isBlank() ? 3 : 10;
        URI scope = URI.create(ENDPOINT + "?q=" + URLEncoder.encode(query, StandardCharsets.UTF_8) + "&city=" + city
                + "&posted_within_days=" + windowDays + "&response_format=detailed");
        var ids = new HashSet<Long>();
        var matched = new java.util.TreeSet<Long>();
        Instant started = Instant.now();
        LocalDate date = started.atZone(VIETNAM).toLocalDate();
        int expected = -1;
        for (int page = 1; page <= maxPages; page++) {
            JsonNode response = json.readTree(http.get(URI.create(scope + "&limit=" + limit + "&page=" + page), token, 1024 * 1024));
            Feed feed = parse(response, limit);
            if (expected < 0) expected = feed.total();
            if (expected != feed.total() || expected > maxPages * limit)
                throw new IOException("Phạm vi kết quả thay đổi hoặc vượt giới hạn thu thập");
            for (long id : feed.ids())
                if (!ids.add(id)) throw new IOException("Phân trang có mã tin trùng, cần thu thập lại");
            for (JsonNode job : response.get("jobs")) {
                if (matches(job, city, titleAliases, started, windowDays)) matched.add(job.get("id").longValue());
            }
            if (ids.size() == expected) break;
            if (ids.size() > expected || feed.ids().size() < limit)
                throw new IOException("Danh sách tin không đầy đủ");
        }
        if (ids.isEmpty() || ids.size() != expected)
            throw new IOException("Phản hồi rỗng hoặc thiếu; giữ kết quả đã duyệt");
        if (matched.isEmpty()) throw new IOException("Không có tin khớp tên nghề đã đối chiếu");
        if (!date.equals(LocalDate.now(VIETNAM))) throw new IOException("Lượt lấy mẫu đi qua ngày thống kê");
        var payload = new java.util.HashMap<String, Object>(Map.of(
                "openJobPostingsCount", matched.size(), "coverage", "Tin IT đang mở, đăng gần đây và khớp chức danh",
                "query", query, "city", city, "sampled", true));
        payload.put("observationWindowDays", windowDays);
        payload.put("titleAliases", titleAliases);
        payload.put("providerResultCount", expected);
        payload.put("matchedIdsDigest", digest(matched.toString()));
        payload.put("demandScore", SampleMetrics.score(matched.size(), referenceCount));
        payload.put("referenceCount", referenceCount > 0 ? referenceCount : null);
        payload.put("growthRatePct", null);
        payload.put("competitiveIndex", null);
        return List.of(new Observation("SAMPLED_LMI", scope, occupationId + ":" + city + ":" + referenceCount
                + ":" + windowDays + ":" + digest(titleAliases.toString()) + ":" + query,
                date.toString(), date, REGIONS.get(city), occupationId, payload));
    }

    static boolean matches(JsonNode job, String city, List<String> aliases, Instant at, int windowDays) throws IOException {
        if (!city.equals(job.path("city").asText())) throw new IOException("Tin tuyển dụng thiếu hoặc sai thành phố của truy vấn");
        Instant posted;
        try { posted = Instant.parse(job.path("posted_at").asText()); }
        catch (java.time.format.DateTimeParseException error) { throw new IOException("Tin tuyển dụng thiếu ngày đăng hợp lệ"); }
        if (posted.isAfter(at) || posted.isBefore(at.minus(java.time.Duration.ofDays(windowDays))))
            throw new IOException("Tin tuyển dụng nằm ngoài cửa sổ ngày đã cấu hình");
        String title = " " + normalize(job.path("title").asText()) + " ";
        return aliases.stream().anyMatch(alias -> title.contains(" " + alias + " "));
    }

    private static String normalize(String input) {
        return java.text.Normalizer.normalize(input, java.text.Normalizer.Form.NFKC)
                .toLowerCase(java.util.Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").strip();
    }

    static String digest(String value) {
        try {
            return java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException error) { throw new IllegalStateException(error); }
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
