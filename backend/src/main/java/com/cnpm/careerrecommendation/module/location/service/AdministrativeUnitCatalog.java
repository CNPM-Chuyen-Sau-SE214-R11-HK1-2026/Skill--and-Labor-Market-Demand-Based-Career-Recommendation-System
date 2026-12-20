package com.cnpm.careerrecommendation.module.location.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/**
 * In-memory catalog of official Vietnam administrative units (34 provinces/cities and their wards),
 * loaded once at startup from {@code data/vn-admin-units.json}.
 */
@Component
public class AdministrativeUnitCatalog {

    public static final String DEFAULT_RESOURCE_PATH = "data/vn-admin-units.json";
    private static final TypeReference<List<RawProvince>> RAW_PROVINCE_LIST_TYPE = new TypeReference<>() {};

    private final List<ProvinceUnit> provinces;
    private final Map<String, ProvinceUnit> provincesByCode;
    private final Map<String, List<WardUnit>> wardsByProvinceCode;
    private final Map<String, WardUnit> wardsByCode;

    @Autowired
    public AdministrativeUnitCatalog(ObjectMapper objectMapper) {
        this(readFromClasspath(objectMapper, DEFAULT_RESOURCE_PATH));
    }

    private AdministrativeUnitCatalog(List<RawProvince> rawProvinces) {
        List<ProvinceUnit> provinceList = new ArrayList<>();
        Map<String, ProvinceUnit> provinceMap = new LinkedHashMap<>();
        Map<String, List<WardUnit>> provinceWardsMap = new LinkedHashMap<>();
        Map<String, WardUnit> wardMap = new LinkedHashMap<>();

        if (rawProvinces != null) {
            for (RawProvince rawProvince : rawProvinces) {
                if (rawProvince == null) {
                    continue;
                }
                String provinceCode = trimToNull(rawProvince.code());
                String provinceName = trimToNull(rawProvince.fullName());
                if (provinceCode == null || provinceName == null) {
                    continue;
                }
                ProvinceUnit province = new ProvinceUnit(provinceCode, provinceName);
                provinceList.add(province);
                provinceMap.put(provinceCode, province);

                List<WardUnit> wardList = new ArrayList<>();
                if (rawProvince.wards() != null) {
                    for (RawWard rawWard : rawProvince.wards()) {
                        if (rawWard == null) {
                            continue;
                        }
                        String wardCode = trimToNull(rawWard.code());
                        String wardName = trimToNull(rawWard.fullName());
                        if (wardCode == null || wardName == null) {
                            continue;
                        }
                        String wardProvinceCode = trimToNull(rawWard.provinceCode());
                        String effectiveProvinceCode = wardProvinceCode != null ? wardProvinceCode : provinceCode;
                        if (!provinceCode.equals(effectiveProvinceCode)) {
                            throw new IllegalStateException(
                                    "Dữ liệu danh mục hành chính không nhất quán: phường "
                                            + wardCode
                                            + " có mã tỉnh "
                                            + effectiveProvinceCode
                                            + " nhưng nằm trong tỉnh "
                                            + provinceCode);
                        }
                        WardUnit ward = new WardUnit(wardCode, wardName, effectiveProvinceCode);
                        wardList.add(ward);
                        wardMap.put(wardCode, ward);
                    }
                }
                provinceWardsMap.put(provinceCode, List.copyOf(wardList));
            }
        }

        this.provinces = List.copyOf(provinceList);
        this.provincesByCode = Collections.unmodifiableMap(provinceMap);
        this.wardsByProvinceCode = Collections.unmodifiableMap(provinceWardsMap);
        this.wardsByCode = Collections.unmodifiableMap(wardMap);
    }

    public static AdministrativeUnitCatalog fromClasspath(ObjectMapper objectMapper, String resourcePath) {
        return new AdministrativeUnitCatalog(readFromClasspath(objectMapper, resourcePath));
    }

    public static AdministrativeUnitCatalog fromInputStream(ObjectMapper objectMapper, InputStream inputStream) {
        try {
            List<RawProvince> rawProvinces = objectMapper.readValue(inputStream, RAW_PROVINCE_LIST_TYPE);
            return new AdministrativeUnitCatalog(rawProvinces);
        } catch (IOException ex) {
            throw new IllegalStateException("Không thể đọc dữ liệu danh mục đơn vị hành chính.", ex);
        }
    }

    public static AdministrativeUnitCatalog fromJson(ObjectMapper objectMapper, String json) {
        if (json == null) {
            throw new IllegalArgumentException("Chuỗi JSON danh mục đơn vị hành chính không được để trống.");
        }
        try (InputStream stream = new java.io.ByteArrayInputStream(json.getBytes(StandardCharsets.UTF_8))) {
            return fromInputStream(objectMapper, stream);
        } catch (IOException ex) {
            throw new IllegalStateException("Không thể phân tích JSON danh mục đơn vị hành chính.", ex);
        }
    }

    public List<ProvinceUnit> getProvinces() {
        return provinces;
    }

    public Optional<ProvinceUnit> findProvince(String provinceCode) {
        String normalized = trimToNull(provinceCode);
        return normalized == null ? Optional.empty() : Optional.ofNullable(provincesByCode.get(normalized));
    }

    public Optional<List<WardUnit>> findWardsByProvince(String provinceCode) {
        String normalized = trimToNull(provinceCode);
        return normalized == null ? Optional.empty() : Optional.ofNullable(wardsByProvinceCode.get(normalized));
    }

    public Optional<WardUnit> findWard(String wardCode) {
        String normalized = trimToNull(wardCode);
        return normalized == null ? Optional.empty() : Optional.ofNullable(wardsByCode.get(normalized));
    }

    public Optional<WardUnit> findWardInProvince(String provinceCode, String wardCode) {
        String normalizedProvince = trimToNull(provinceCode);
        if (normalizedProvince == null) {
            return Optional.empty();
        }
        return findWard(wardCode)
                .filter(ward -> normalizedProvince.equals(ward.provinceCode()));
    }

    public int provinceCount() {
        return provinces.size();
    }

    public int wardCount() {
        return wardsByCode.size();
    }

    private static List<RawProvince> readFromClasspath(ObjectMapper objectMapper, String resourcePath) {
        ClassPathResource resource = new ClassPathResource(resourcePath);
        try (InputStream stream = resource.getInputStream()) {
            return objectMapper.readValue(stream, RAW_PROVINCE_LIST_TYPE);
        } catch (IOException ex) {
            throw new IllegalStateException(
                    "Không thể nạp danh mục đơn vị hành chính từ tài nguyên: " + resourcePath, ex);
        }
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public record ProvinceUnit(String code, String name) {
    }

    public record WardUnit(String code, String name, String provinceCode) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record RawProvince(
            @JsonProperty("Code") String code,
            @JsonProperty("FullName") String fullName,
            @JsonProperty("Wards") List<RawWard> wards) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record RawWard(
            @JsonProperty("Code") String code,
            @JsonProperty("FullName") String fullName,
            @JsonProperty("ProvinceCode") String provinceCode) {
    }
}
