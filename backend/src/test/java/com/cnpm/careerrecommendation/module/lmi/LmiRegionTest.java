package com.cnpm.careerrecommendation.module.lmi;

import com.cnpm.careerrecommendation.module.lmi.service.LmiRegion;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;

class LmiRegionTest {
    @Test void canonicalAliasesAndCustomRegions() {
        assertEquals("DANANG", LmiRegion.normalize(" Đà Nẵng "));
        assertEquals("DANANG", LmiRegion.normalize("TP. Đà Nẵng"));
        assertEquals("HANOI", LmiRegion.normalize("Hà Nội"));
        assertEquals("HCMC", LmiRegion.normalize("TP. Hồ Chí Minh"));
        assertEquals("NATIONAL", LmiRegion.normalize("Toàn quốc"));
        assertEquals("NATIONAL", LmiRegion.normalize(null));
        assertEquals("CUSTOM REGION", LmiRegion.normalize("custom region"));
        assertEquals("TECHJOBS_DANANG", LmiRegion.normalize("TECHJOBS_DANANG"));
    }
}
