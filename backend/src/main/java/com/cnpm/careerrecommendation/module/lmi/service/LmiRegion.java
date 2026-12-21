package com.cnpm.careerrecommendation.module.lmi.service;

import java.text.Normalizer;
import java.util.Locale;

/** Canonical aliases for new imports only; unknown regions keep existing uppercase semantics. */
public final class LmiRegion {
    private LmiRegion() {}
    public static String normalize(String value) {
        if (value == null || value.isBlank()) return "NATIONAL";
        String upper = value.strip().toUpperCase(Locale.ROOT);
        String key = Normalizer.normalize(upper, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").replace('\u0110', 'D').replaceAll("[.\\s_-]", "");
        return switch (key) {
            case "NATIONAL", "TOANQUOC", "CANUOC" -> "NATIONAL";
            case "HCMC", "HOCHIMINH", "TPHOCHIMINH", "THANHPHOHOCHIMINH", "SAIGON" -> "HCMC";
            case "HANOI", "TPHANOI", "THANHPHOHANOI" -> "HANOI";
            case "DANANG", "TPDANANG", "THANHPHODANANG" -> "DANANG";
            default -> upper;
        };
    }
}
