package com.cnpm.careerrecommendation.module.ingestion;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.io.TempDir;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class VersionedProviderTest {
    @Test
    void checksTechJobsScopeAndAliases() throws Exception {
        var mapper = new ObjectMapper();
        var job = mapper.readTree("""
                {"city":"hcm","posted_at":"2026-12-17T08:00:00Z","title":"Full-Stack Developer (TypeScript)"}
                """);
        var now = Instant.parse("2026-12-20T08:00:00Z");
        assertThat(TechJobsProvider.matches(job, "hcm", List.of("full stack developer"), now, 7)).isTrue();
        assertThat(TechJobsProvider.matches(job, "hcm", List.of("software developer"), now, 7)).isFalse();
        assertThatThrownBy(() -> TechJobsProvider.matches(job, "hanoi", List.of("developer"), now, 7))
                .isInstanceOf(IOException.class);
        assertThatThrownBy(() -> TechJobsProvider.matches(job, "hcm", List.of("developer"), now, 2))
                .isInstanceOf(IOException.class);
    }

    @Test
    void rejectsUnverifiedOrMixedFallback(@TempDir Path directory) throws Exception {
        for (String table : OnetJsonRelease.TABLES) Files.writeString(directory.resolve(table + ".json"), "{}");
        assertThatThrownBy(() -> OnetJsonRelease.collect(uri -> { throw new IOException("Fixture nguồn gián đoạn"); },
                directory.toString(), "aa,bb,cc")).isInstanceOf(IOException.class).hasMessageContaining("mã kiểm tra");
    }

    @Test
    void rejectsIncompleteAndDuplicateRecruitmentResults() throws Exception {
        var http = org.mockito.Mockito.mock(ProviderHttp.class);
        var provider = new TechJobsProvider(http, new ObjectMapper(), true, 20, "",
                "Software Developer", "hcm", 6, 6, 7, "software developer");
        var when = java.time.Instant.now().minusSeconds(3_600);
        String job = """
                {"id":42,"title":"Software Developer","city":"hcm","posted_at":"%s"}
                """.formatted(when).strip();
        var reply = org.mockito.Mockito.when(http.get(org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.eq(""), org.mockito.ArgumentMatchers.eq(1024 * 1024)));
        reply.thenReturn(("{\"total\":2,\"jobs\":[" + job + "]}").getBytes(java.nio.charset.StandardCharsets.UTF_8),
                ("{\"total\":2,\"jobs\":[" + job + "," + job + "]}").getBytes(java.nio.charset.StandardCharsets.UTF_8));
        assertThatThrownBy(provider::collect).isInstanceOf(IOException.class).hasMessageContaining("không đầy đủ");
        assertThatThrownBy(provider::collect).isInstanceOf(IOException.class).hasMessageContaining("mã tin trùng");
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "ONET_31_1_VERIFIED_DIR", matches = ".+")
    void parsesRealOnet31_1AndPreservesIdentityAfterFallback() throws Exception {
        Path directory = Path.of(System.getenv("ONET_31_1_VERIFIED_DIR"));
        var hashes = new java.util.ArrayList<String>();
        for (String table : OnetJsonRelease.TABLES)
            hashes.add(OnetJsonRelease.digest(Files.readAllBytes(directory.resolve(table + ".json"))));
        var primary = OnetJsonRelease.collect(uri -> Files.readAllBytes(directory.resolve(Path.of(uri.getPath()).getFileName())),
                "", "");
        var fallback = OnetJsonRelease.collect(uri -> { throw new IOException("Fixture nguồn gián đoạn"); },
                directory.toString(), String.join(",", hashes));
        assertThat(primary.observations()).hasSizeGreaterThan(30_000);
        assertThat(primary.observations()).anyMatch(row -> row.externalId().equals("15-1252.00:2.A.1.a"));
        assertThat(fallback.observations()).isEqualTo(primary.observations());
        assertThat(fallback.fallbackNote()).contains("31.1");
        System.out.println("O*NET 31.1: " + primary.observations().size() + " quan sát");
    }
}
