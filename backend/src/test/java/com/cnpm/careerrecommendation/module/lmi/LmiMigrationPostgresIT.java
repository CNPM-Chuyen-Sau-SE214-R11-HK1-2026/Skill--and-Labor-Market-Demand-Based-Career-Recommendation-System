package com.cnpm.careerrecommendation.module.lmi;

import java.sql.DriverManager;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class LmiMigrationPostgresIT {
    private Flyway flyway(String schema, String target) {
        return Flyway.configure().dataSource(System.getenv("AUTH_TEST_DATABASE_URL"),
                System.getenv("AUTH_TEST_DATABASE_USER"), System.getenv("AUTH_TEST_DATABASE_PASSWORD"))
                .schemas(schema).defaultSchema(schema).target(target).load();
    }

    @Test
    void freshInstallAndUpgradePreserveRecordsAndEditedSeedProvenance() throws Exception {
        String schema = "qa_lmi_" + UUID.randomUUID().toString().replace("-", "");
        try (var connection = DriverManager.getConnection(System.getenv("AUTH_TEST_DATABASE_URL"),
                System.getenv("AUTH_TEST_DATABASE_USER"), System.getenv("AUTH_TEST_DATABASE_PASSWORD"));
             var statement = connection.createStatement()) {
            flyway(schema, "17").migrate();
            statement.execute("set search_path to " + schema);
            long before;
            try (var rs = statement.executeQuery("select count(*) from market_demand_indicators")) {
                rs.next(); before = rs.getLong(1);
            }
            statement.executeUpdate("""
                update market_demand_indicators set demand_score=1,updated_at=now()
                where id=(select min(id) from market_demand_indicators where snapshot_date='2026-08-01')
                """);
            flyway(schema, "latest").migrate();
            flyway(schema, "latest").validate();
            try (var rs = statement.executeQuery("select count(*) from market_demand_indicators")) {
                rs.next(); assertThat(rs.getLong(1)).isEqualTo(before);
            }
            try (var rs = statement.executeQuery("select data_origin from market_demand_indicators where demand_score=1")) {
                assertThat(rs.next()).isTrue(); assertThat(rs.getString(1)).isEqualTo("LEGACY");
            }
            try (var rs = statement.executeQuery("select count(*) from market_demand_indicators where data_origin='SYNTHETIC'")) {
                rs.next(); assertThat(rs.getInt(1)).isEqualTo(143);
            }
            statement.execute("drop schema " + schema + " cascade");
            String fresh = schema + "_fresh";
            flyway(fresh, "latest").migrate();
            flyway(fresh, "latest").validate();
            statement.execute("drop schema " + fresh + " cascade");
        }
    }
}
