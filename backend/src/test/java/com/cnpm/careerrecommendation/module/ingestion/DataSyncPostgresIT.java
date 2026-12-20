package com.cnpm.careerrecommendation.module.ingestion;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.nio.file.Files;
import java.nio.file.Path;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;

import static org.assertj.core.api.Assertions.assertThat;

@EnabledIfEnvironmentVariable(named = "INGESTION_TEST_DATABASE_URL", matches = ".+")
class DataSyncPostgresIT {
    @Test
    @EnabledIfEnvironmentVariable(named = "ONET_VALIDATION_ARCHIVE", matches = ".+")
    void stagesRealArchiveInFreshIsolatedSchema() throws Exception {
        String url = isolatedUrl();
        String user = System.getenv("AUTH_TEST_DATABASE_USER"), password = System.getenv("AUTH_TEST_DATABASE_PASSWORD");
        String schema = "sync_" + UUID.randomUUID().toString().replace("-", "");
        var flyway = Flyway.configure().dataSource(url, user, password).schemas(schema).load();
        flyway.migrate();
        assertThat(flyway.info().applied())
                .filteredOn(migration -> migration.getVersion() != null)
                .extracting(migration -> migration.getVersion().getVersion())
                .contains("8", "9", "10", "11");
        flyway.validate();
        var source = new DriverManagerDataSource(url + "?currentSchema=" + schema, user, password);
        var db = new JdbcTemplate(source);
        var archive = Path.of(System.getenv("ONET_VALIDATION_ARCHIVE"));
        var provider = new OnetProvider(new ProviderHttp(), true, 10);
        var mirror = new SyncProvider() {
            public String name() { return provider.name(); }
            public boolean enabled() { return true; }
            public int priority() { return provider.priority(); }
            public List<Observation> collect() throws IOException { return OnetProvider.parse(Files.readAllBytes(archive)); }
        };
        var service = new DataSyncService(db, new TransactionTemplate(new DataSourceTransactionManager(source)),
                new ObjectMapper(), List.of(mirror), true, "-", null);
        try {
            assertThat(service.submit("ONET", "Kiểm thử bản tải thật")).isTrue();
            await(service, 120);
            assertThat(service.overview().runs().get(0)).containsEntry("status", "SUCCESS").containsEntry("inserted_count", 32341);
            assertThat(db.queryForObject("""
                    select count(*) from data_sync_observations where status='PENDING' and source_version='30.3'
                    and provider='ONET' and occupation_id is null
                    """, Long.class)).isEqualTo(32341L);
        } finally { service.stop(); }
    }

    @Test
    void upgradesV7ThroughV11AndPreservesCatalogAndApprovedObservation() throws Exception {
        String url = isolatedUrl();
        String user = System.getenv("AUTH_TEST_DATABASE_USER"), password = System.getenv("AUTH_TEST_DATABASE_PASSWORD");
        String schema = "sync_" + UUID.randomUUID().toString().replace("-", "");
        var base = Flyway.configure().dataSource(url, user, password).schemas(schema);
        base.target("7").load().migrate();
        var dbSource = new DriverManagerDataSource(url + "?currentSchema=" + schema, user, password);
        var db = new JdbcTemplate(dbSource);
        var occupations = catalog(db);
        assertThat(base.target("8").load().migrate().migrationsExecuted).isEqualTo(1);
        assertThat(base.target("9").load().migrate().migrationsExecuted).isEqualTo(1);
        assertThat(base.target("10").load().migrate().migrationsExecuted).isEqualTo(1);
        var good = new SyncProvider.Observation("OCCUPATION", URI.create("https://example.invalid/taxonomy"),
                "11-1011.00", "1", null, null, null, Map.of("title", "Fixture"));
        var started = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var provider = new Fixture(good, started, release);
        var transaction = new TransactionTemplate(new DataSourceTransactionManager(dbSource));
        var service = new DataSyncService(db, transaction, new ObjectMapper(), List.of(provider), true, "0 0 4 * * *", null);
        var disabled = new DataSyncService(db, transaction, new ObjectMapper(), List.of(provider), false, "0 0 4 * * *", null);
        try {
            disabled.scheduled();
            assertThat(disabled.submit("TEST", "Kiểm thử")).isFalse();
            assertThat(disabled.overview().nextRun()).isNull();
            assertThat(disabled.overview().runs()).isEmpty();
            assertThat(service.overview().nextRun()).isAfter(java.time.Instant.now());
            assertThat(service.submit("TEST", "Kiểm thử")).isTrue();
            assertThat(started.await(5, TimeUnit.SECONDS)).isTrue();
            assertThat(service.submit("TEST", "Kiểm thử")).isFalse();
            release.countDown();
            await(service);
            long occupationId = ((Number) occupations.get(0).get("id")).longValue();
            long observationId = ((Number) service.observations("PENDING", Long.MAX_VALUE).get(0).get("id")).longValue();
            assertThat(service.review(observationId, true, null, null, "Kiểm thử")).isFalse();
            assertThat(service.review(observationId, true, occupationId, null, "Kiểm thử")).isTrue();
            service.scheduled();
            await(service);
            assertThat(service.overview().runs().get(0))
                    .containsEntry("duplicate_count", 1).containsEntry("requested_by", "Lịch tự động");
            provider.phase = 1;
            assertThat(service.submit("TEST", "Kiểm thử")).isTrue();
            await(service);
            assertThat(service.overview().runs().get(0)).containsEntry("status", "FAILED");
            provider.phase = 2;
            assertThat(service.submit("TEST", "Kiểm thử")).isTrue();
            await(service);
            assertThat(service.overview().runs().get(0)).containsEntry("status", "FAILED");
            assertThat(service.observations("PENDING", Long.MAX_VALUE)).isEmpty();
            var approved = service.observations("APPROVED", Long.MAX_VALUE);
            assertThat(approved).hasSize(1);
            var lmi = db.queryForList("select * from market_demand_indicators order by id");
            var next = base.target("11").load();
            assertThat(next.migrate().migrationsExecuted).isEqualTo(1);
            next.validate();
            assertThat(service.observations("APPROVED", Long.MAX_VALUE)).isEqualTo(approved);
            assertThat(db.queryForList("select * from market_demand_indicators order by id")).isEqualTo(lmi);
            assertThat(catalog(db)).isEqualTo(occupations);
        } finally { service.stop(); disabled.stop(); }
    }

    private static List<Map<String,Object>> catalog(JdbcTemplate db) {
        return db.queryForList("select id,code,title from occupations order by id");
    }

    private static void await(DataSyncService service) throws Exception {
        await(service, 10);
    }

    private static void await(DataSyncService service, int seconds) throws Exception {
        long start = System.nanoTime();
        while (service.overview().busy() && System.nanoTime() - start < TimeUnit.SECONDS.toNanos(seconds)) Thread.sleep(150);
        assertThat(service.overview().busy()).isFalse();
    }

    private static String isolatedUrl() {
        String url = System.getenv("INGESTION_TEST_DATABASE_URL");
        if (!url.matches("jdbc:postgresql://(localhost|127\\.0\\.0\\.1):[0-9]+/sync_isolated"))
            throw new IllegalArgumentException("Cần cơ sở dữ liệu sync_isolated trên localhost");
        return url;
    }

    private static final class Fixture implements SyncProvider {
        private final Observation good;
        private final CountDownLatch started;
        private final CountDownLatch release;
        volatile int phase;
        Fixture(Observation good, CountDownLatch started, CountDownLatch release) {
            this.good = good;
            this.started = started;
            this.release = release;
        }
        public String name() { return "TEST"; }
        public boolean enabled() { return true; }
        public int priority() { return 1; }
        public List<Observation> collect() throws Exception {
            started.countDown();
            if (!release.await(5, TimeUnit.SECONDS) || phase == 1) throw new IOException("Mất kết nối giả lập");
            if (phase == 2) return List.of(new Observation("OCCUPATION", good.source(), "new", "1", null, null, null, good.payload()),
                    new Observation("SAMPLED_LMI", good.source(), "invalid", "1", null, null, Long.MAX_VALUE, good.payload()));
            return List.of(good);
        }
    }
}
