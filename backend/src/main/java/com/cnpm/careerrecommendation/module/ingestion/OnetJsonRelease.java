package com.cnpm.careerrecommendation.module.ingestion;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

final class OnetJsonRelease {
    static final String VERSION = "31.1";
    static final String BASE = "https://www.onetcenter.org/dl_files/database/db_31_1_json/";
    static final List<String> TABLES = List.of("occupation_data", "essential_skills", "transferable_skills");
    static final int LIMIT = 24 * 1024 * 1024;
    private OnetJsonRelease() {}

    interface Download { byte[] read(URI uri) throws IOException, InterruptedException; }

    static SyncProvider.CollectionBatch collect(Download download, String cachedDirectory, String verifiedHashes)
            throws IOException, InterruptedException {
        var rows = new HashMap<String, byte[]>();
        boolean cached = false;
        try {
            for (String table : TABLES) rows.put(table, download.read(source(table)));
        } catch (IOException sourceFailure) {
            if (cachedDirectory.isBlank() || verifiedHashes.isBlank()) throw sourceFailure;
            String[] hashes = verifiedHashes.strip().split(",", -1);
            if (hashes.length != TABLES.size()) throw new IOException("Thiếu mã kiểm tra của bản dự phòng O*NET");
            rows.clear();
            for (int i = 0; i < TABLES.size(); i++) {
                String table = TABLES.get(i);
                byte[] data;
                try (var stream = Files.newInputStream(Path.of(cachedDirectory).resolve(table + ".json"))) {
                    data = stream.readNBytes(LIMIT + 1);
                }
                if (data.length > LIMIT || !digest(data).equalsIgnoreCase(hashes[i].strip()))
                    throw new IOException("Bản dự phòng O*NET không khớp mã kiểm tra đã xác nhận");
                rows.put(table, data);
            }
            cached = true;
        }
        return new SyncProvider.CollectionBatch(parse(rows), cached ? "Dự phòng O*NET 31.1 đã xác minh mã kiểm tra" : null);
    }

    static List<SyncProvider.Observation> parse(Map<String, byte[]> files) throws IOException {
        var result = new ArrayList<SyncProvider.Observation>();
        var codes = new HashSet<String>();
        var skills = new HashMap<String, String>();
        var relationKeys = new HashSet<String>();
        ObjectMapper mapper = new ObjectMapper();
        for (JsonNode row : read(mapper, files, "occupation_data")) {
            String code = required(row, "onetsoc_code");
            if (!code.matches("[0-9]{2}-[0-9]{4}\\.[0-9]{2}") || !codes.add(code)) throw invalid();
            result.add(item("occupation_data", "OCCUPATION", code,
                    Map.of("title", required(row, "title"), "description", required(row, "description"))));
        }
        for (String table : TABLES.subList(1, TABLES.size())) {
            int count = 0;
            for (JsonNode row : read(mapper, files, table)) {
                if (!"IM".equals(required(row, "scale_id")) || "Y".equals(row.path("recommend_suppress").asText())
                        || "Y".equals(row.path("not_relevant").asText())) continue;
                String occupation = required(row, "onetsoc_code");
                String skill = required(row, "element_id");
                String name = required(row, "element_name");
                JsonNode value = row.path("data_value");
                if (!value.isNumber() || !codes.contains(occupation) || !relationKeys.add(occupation + ":" + skill))
                    throw invalid();
                BigDecimal importance = value.decimalValue();
                if (importance.compareTo(BigDecimal.ONE) < 0 || importance.compareTo(BigDecimal.valueOf(5)) > 0)
                    throw invalid();
                String old = skills.putIfAbsent(skill, name);
                if (old != null && !old.equals(name)) throw invalid();
                if (old == null) result.add(item(table, "SKILL", skill, Map.of("name", name)));
                result.add(item(table, "OCCUPATION_SKILL", occupation + ":" + skill, Map.of(
                        "occupationCode", occupation, "skillCode", skill, "importance", importance,
                        "observationPeriod", required(row, "date_updated"), "sourceTable", table)));
                count++;
            }
            if (count == 0) throw invalid();
        }
        return result;
    }

    private static JsonNode read(ObjectMapper json, Map<String, byte[]> files, String table) throws IOException {
        byte[] data = files.get(table);
        if (data == null || data.length > LIMIT) throw invalid();
        var manifest = json.readTree(data);
        if (manifest == null || !table.equals(manifest.path("table_id").asText())
                || !("https://www.onetcenter.org/dictionary/31.1/json/" + table + ".html")
                        .equals(manifest.path("data_dictionary").asText())
                || !manifest.path("row").isArray() || manifest.path("row").isEmpty()) throw invalid();
        return manifest.get("row");
    }

    private static String required(JsonNode row, String name) throws IOException {
        var value = row.path(name);
        if (!value.isTextual() || value.textValue().isBlank()) throw invalid();
        return value.textValue().strip();
    }

    private static SyncProvider.Observation item(String table, String kind, String key, Map<String, Object> fields) {
        var payload = new HashMap<>(fields);
        payload.put("attribution", "Cơ sở dữ liệu O*NET® 31.1, USDOL/ETA, CC BY 4.0");
        payload.put("license", "https://creativecommons.org/licenses/by/4.0/");
        return new SyncProvider.Observation(kind, source(table), key, VERSION, null, null, null, payload);
    }

    private static URI source(String table) { return URI.create(BASE + table + ".json"); }
    private static IOException invalid() { return new IOException("Cấu trúc hoặc nội dung O*NET 31.1 không hợp lệ"); }
    static String digest(byte[] data) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data)); }
        catch (java.security.NoSuchAlgorithmException error) { throw new IllegalStateException(error); }
    }
}
