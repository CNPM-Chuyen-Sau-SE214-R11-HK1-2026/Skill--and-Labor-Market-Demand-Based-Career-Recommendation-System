package com.cnpm.careerrecommendation.module.ingestion;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import static org.assertj.core.api.Assertions.*;

class ProviderParsingTest {
    private final ObjectMapper json = new ObjectMapper();
    private static final String HEADER = "O*NET-SOC Code\tElement ID\tElement Name\tScale ID\tData Value\tN\tStandard Error\tLower CI Bound\tUpper CI Bound\tRecommend Suppress\tNot Relevant\tDate\tDomain Source\n";

    @Test
    void parsesTaxonomyWithoutInferringLocalCodes() throws IOException {
        var items = OnetProvider.parse(fixture());
        assertThat(items).hasSize(5);
        var item = items.stream().filter(row -> row.externalId().equals("11-1011.00:2.A.1")).findFirst().orElseThrow();
        assertThat(item.occupationId()).isNull();
        assertThat(item.payload()).containsEntry("observationPeriod", "08/2023");
        var maps = Map.of("OCCUPATION:11-1011.00", new DataSyncService.Mapping(25L, null),
                "SKILL:2.A.1", new DataSyncService.Mapping(null, 14L));
        assertThat(DataSyncService.suggestedMapping(item, maps)).isEqualTo(new DataSyncService.Mapping(25L, 14L));
        assertThatThrownBy(() -> OnetProvider.parse(new byte[0])).isInstanceOf(IOException.class);
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "ONET_VALIDATION_ARCHIVE", matches = ".+")
    void parsesActualDownloadedRelease() throws IOException {
        var items = OnetProvider.parse(Files.readAllBytes(Path.of(System.getenv("ONET_VALIDATION_ARCHIVE"))));
        long occupations = items.stream().filter(row -> row.kind().equals("OCCUPATION")).count();
        long skills = items.stream().filter(row -> row.kind().equals("SKILL")).count();
        long relations = items.size() - occupations - skills;
        assertThat(occupations).isEqualTo(1016);
        assertThat(skills).isGreaterThan(30);
        assertThat(relations).isGreaterThan(10_000);
        System.out.printf("O*NET 30.3: %d nghề, %d kỹ năng, %d quan hệ%n", occupations, skills, relations);
    }

    @Test
    void rejectsPartialAndMalformedResponsesWithoutConfusingZero() throws IOException {
        assertThat(TechJobsProvider.parse(json.readTree("{\"jobs\":[],\"total\":0}"), 10).total()).isZero();
        assertThat(TechJobsProvider.parse(json.readTree("{\"jobs\":[{\"id\":7,\"title\":\"Lập trình\"}],\"total\":1}"), 10).ids())
                .containsExactly(7L);
        for (String response : new String[] {
                "{\"jobs\":[],\"total\":44,\"notice\":\"giới hạn\"}",
                "{\"jobs\":[{\"id\":null}],\"total\":1}", "{\"jobs\":[],\"total\":null}", "{}" }) {
            assertThatThrownBy(() -> TechJobsProvider.parse(json.readTree(response), 10)).isInstanceOf(IOException.class);
        }
        assertThat(SampleMetrics.score(0, 20)).isEqualByComparingTo("0");
        assertThat(SampleMetrics.score(20, 20)).isEqualByComparingTo("50");
        assertThat(SampleMetrics.score(7, 0)).isNull();
        assertThat(SampleMetrics.growth(0, 10)).isEqualByComparingTo("-100");
        assertThat(SampleMetrics.growth(10, 0)).isNull();
        assertThat(SampleMetrics.growth(10, null)).isNull();
    }

    private static byte[] fixture() throws IOException {
        var bytes = new ByteArrayOutputStream();
        try (var zip = new ZipOutputStream(bytes)) {
            add(zip, "Occupation Data.txt", "O*NET-SOC Code\tTitle\tDescription\n11-1011.00\tChief Executives\tLead teams\n");
            add(zip, "Essential Skills.txt", HEADER + "11-1011.00\t2.A.1\tReading\tIM\t4.2\t8\t0.1\t3\t5\tN\tn/a\t08/2023\tAnalyst\n");
            add(zip, "Transferable Skills.txt", HEADER + "11-1011.00\t2.B.1\tSpeaking\tIM\t3.2\t8\t0.1\t3\t5\tN\tn/a\t08/2023\tAnalyst\n");
        }
        return bytes.toByteArray();
    }

    private static void add(ZipOutputStream zip, String file, String data) throws IOException {
        zip.putNextEntry(new ZipEntry("db/" + file));
        zip.write(data.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        zip.closeEntry();
    }
}
