package com.cnpm.careerrecommendation.module.ingestion;

import java.math.BigDecimal;
import java.math.RoundingMode;

final class SampleMetrics {
    private SampleMetrics() {}
    static BigDecimal score(int count, int referenceCount) {
        if (referenceCount <= 0) return null;
        return BigDecimal.valueOf(count).multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf((long) count + referenceCount), 2, RoundingMode.HALF_UP);
    }

    static BigDecimal growth(int count, Integer previous) {
        if (previous == null || previous == 0) return null;
        return BigDecimal.valueOf((long) count - previous).multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(previous), 2, RoundingMode.HALF_UP);
    }
}
