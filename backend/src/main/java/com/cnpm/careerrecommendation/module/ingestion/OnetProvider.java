package com.cnpm.careerrecommendation.module.ingestion;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.zip.ZipInputStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
class OnetProvider implements SyncProvider {
    static final URI SOURCE = URI.create("https://www.onetcenter.org/dl_files/database/db_30_3_text.zip");
    static final String VERSION = "30.3";
    private static final Set<String> FILES = Set.of("Occupation Data.txt", "Essential Skills.txt", "Transferable Skills.txt");
    private final ProviderHttp http;
    private final boolean enabled;
    private final int priority;
    private final String version;
    private final String fallbackDirectory;
    private final String verifiedHashes;

    @org.springframework.beans.factory.annotation.Autowired
    OnetProvider(ProviderHttp http, @Value("${CAREERREC_ONET_ENABLED:false}") boolean enabled,
                 @Value("${CAREERREC_ONET_PRIORITY:10}") int priority,
                 @Value("${CAREERREC_ONET_VERSION:30.3}") String version,
                 @Value("${CAREERREC_ONET_FALLBACK_DIR:}") String fallbackDirectory,
                 @Value("${CAREERREC_ONET_FALLBACK_HASHES:}") String verifiedHashes) {
        this.http = http;
        this.enabled = enabled;
        this.priority = priority;
        this.version = version;
        this.fallbackDirectory = fallbackDirectory;
        this.verifiedHashes = verifiedHashes;
    }

    OnetProvider(ProviderHttp http, boolean enabled, int priority) {
        this(http, enabled, priority, VERSION, "", "");
    }

    public String name() { return "ONET"; }
    public boolean enabled() { return enabled; }
    public int priority() { return priority; }
    public List<Observation> collect() throws Exception {
        return collectBatch().observations();
    }
    public CollectionBatch collectBatch() throws Exception {
        if (OnetJsonRelease.VERSION.equals(version))
            return OnetJsonRelease.collect(uri -> http.get(uri, "", OnetJsonRelease.LIMIT), fallbackDirectory, verifiedHashes);
        if (!VERSION.equals(version)) throw new IOException("Phiên bản O*NET chưa được hỗ trợ");
        return new CollectionBatch(parse(http.get(SOURCE, "", 24 * 1024 * 1024)), null);
    }

    static List<Observation> parse(byte[] archive) throws IOException {
        Map<String, String> files = new HashMap<>();
        try (var zip = new ZipInputStream(new ByteArrayInputStream(archive))) {
            java.util.zip.ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                String name = entry.getName().replaceFirst("^.*/", "");
                if (!FILES.contains(name)) continue;
                int limit = 12 * 1024 * 1024;
                byte[] bytes = zip.readNBytes(limit + 1);
                if (bytes.length > limit) throw new IOException("Tệp O*NET vượt kích thước cho phép");
                if (files.putIfAbsent(name, new String(bytes, StandardCharsets.UTF_8)) != null)
                    throw new IOException("Gói O*NET có tệp trùng");
            }
        }
        if (!files.keySet().equals(FILES)) throw new IOException("Gói O*NET thiếu bảng nguồn");
        var observations = new ArrayList<Observation>();
        var occupationCodes = new HashSet<String>();
        for (String[] row : rows(files.get("Occupation Data.txt"), "O*NET-SOC Code", "Title", "Description")) {
            if (!row[0].matches("[0-9]{2}-[0-9]{4}\\.[0-9]{2}") || !occupationCodes.add(row[0])
                    || row[1].isBlank() || row[2].isBlank()) throw new IOException("Nghề O*NET không hợp lệ hoặc trùng");
            observations.add(item("OCCUPATION", row[0], Map.of("title", row[1].strip(), "description", row[2].strip())));
        }
        var skills = new HashMap<String, String>();
        var relatedOccupations = new HashSet<String>();
        for (String file : List.of("Essential Skills.txt", "Transferable Skills.txt")) {
            int before = observations.size();
            for (String[] row : rows(files.get(file), "O*NET-SOC Code", "Element ID", "Element Name", "Scale ID",
                    "Data Value", "N", "Standard Error", "Lower CI Bound", "Upper CI Bound",
                    "Recommend Suppress", "Not Relevant", "Date", "Domain Source")) {
                if (!"IM".equals(row[3])) continue;
                if (!occupationCodes.contains(row[0]) || row[1].isBlank() || row[2].isBlank())
                    throw new IOException("Thiếu khóa nghề hoặc kỹ năng O*NET");
                // O*NET có thể đánh dấu một mức quan trọng cần loại khỏi phân tích.
                if ("Y".equals(row[9]) || "Y".equals(row[10])) continue;
                BigDecimal importance;
                try { importance = new BigDecimal(row[4]); }
                catch (NumberFormatException e) { throw new IOException("Mức quan trọng O*NET sai định dạng"); }
                if (importance.compareTo(BigDecimal.ONE) < 0 || importance.compareTo(BigDecimal.valueOf(5)) > 0)
                    throw new IOException("Mức quan trọng O*NET ngoài thang 1–5");
                String old = skills.putIfAbsent(row[1], row[2]);
                if (old != null && !old.equals(row[2])) throw new IOException("Tên kỹ năng O*NET không nhất quán");
                if (old == null) observations.add(item("SKILL", row[1], Map.of("name", row[2])));
                relatedOccupations.add(row[0]);
                observations.add(item("OCCUPATION_SKILL", row[0] + ":" + row[1],
                        Map.of("occupationCode", row[0], "skillCode", row[1], "importance", importance,
                                "observationPeriod", row[11], "sourceTable", file)));
            }
            if (observations.size() == before) throw new IOException("Bảng kỹ năng O*NET rỗng");
        }
        if (occupationCodes.isEmpty() || relatedOccupations.isEmpty()) throw new IOException("Gói O*NET rỗng");
        return observations;
    }

    private static Observation item(String kind, String externalId, Map<String, Object> fields) {
        var payload = new HashMap<>(fields);
        payload.put("attribution", "Cơ sở dữ liệu O*NET® 30.3, USDOL/ETA, CC BY 4.0");
        payload.put("license", "https://creativecommons.org/licenses/by/4.0/");
        return new Observation(kind, SOURCE, externalId, VERSION, null, null, null, payload);
    }

    private static List<String[]> rows(String text, String... expected) throws IOException {
        String[] lines = text.replaceFirst("^\uFEFF", "").split("\\R");
        String[] header = lines[0].split("\t", -1);
        if (header.length < expected.length) throw new IOException("Thiếu cột bảng O*NET");
        for (int i = 0; i < expected.length; i++)
            if (!expected[i].equals(header[i])) throw new IOException("Cột bảng O*NET đã thay đổi");
        var rows = new ArrayList<String[]>();
        for (int i = 1; i < lines.length; i++) {
            if (lines[i].isBlank()) continue;
            String[] row = lines[i].split("\t", -1);
            if (row.length != header.length) throw new IOException("Dòng dữ liệu O*NET sai cấu trúc");
            rows.add(row);
        }
        return rows;
    }
}
