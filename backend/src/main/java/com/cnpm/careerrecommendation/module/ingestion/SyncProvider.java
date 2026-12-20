package com.cnpm.careerrecommendation.module.ingestion;

import java.net.URI;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

interface SyncProvider {
    String name();
    boolean enabled();
    int priority();
    default String compatibleScope() { return name(); }
    List<Observation> collect() throws Exception;
    default CollectionBatch collectBatch() throws Exception { return new CollectionBatch(collect(), null); }

    record CollectionBatch(List<Observation> observations, String fallbackNote) {}

    record Observation(String kind, URI source, String externalId, String version, LocalDate observedOn,
                       String region, Long occupationId, Map<String, Object> payload) {}
}
