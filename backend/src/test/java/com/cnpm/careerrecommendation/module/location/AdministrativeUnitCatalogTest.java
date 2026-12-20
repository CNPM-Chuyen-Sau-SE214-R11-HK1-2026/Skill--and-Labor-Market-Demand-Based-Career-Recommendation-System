package com.cnpm.careerrecommendation.module.location;

import com.cnpm.careerrecommendation.module.location.service.AdministrativeUnitCatalog;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AdministrativeUnitCatalogTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    @DisplayName("Loads official classpath catalog with 34 provinces and 3321 wards")
    void loadsOfficialCatalogFromClasspath() {
        AdministrativeUnitCatalog catalog = new AdministrativeUnitCatalog(objectMapper);

        assertThat(catalog.provinceCount()).isEqualTo(34);
        assertThat(catalog.wardCount()).isEqualTo(3321);
        assertThat(catalog.getProvinces()).hasSize(34);

        assertThat(catalog.findProvince("01"))
                .contains(new AdministrativeUnitCatalog.ProvinceUnit("01", "Thành phố Hà Nội"));
        assertThat(catalog.findProvince("79"))
                .contains(new AdministrativeUnitCatalog.ProvinceUnit("79", "Thành phố Hồ Chí Minh"));
        assertThat(catalog.findProvince("99")).isEmpty();

        assertThat(catalog.findWard("00004"))
                .contains(new AdministrativeUnitCatalog.WardUnit("00004", "Phường Ba Đình", "01"));
        assertThat(catalog.findWard("26737"))
                .contains(new AdministrativeUnitCatalog.WardUnit("26737", "Phường Tân Định", "79"));
        assertThat(catalog.findWard("99999")).isEmpty();

        assertThat(catalog.findWardInProvince("01", "00004")).isPresent();
        assertThat(catalog.findWardInProvince("79", "00004")).isEmpty();
        assertThat(catalog.findWardsByProvince("01")).isPresent()
                .get()
                .satisfies(wards -> assertThat(wards).hasSize(126));
        assertThat(catalog.findWardsByProvince("99")).isEmpty();
    }

    @Test
    @DisplayName("Supports reloading custom JSON fixtures in unit tests")
    void loadsFromCustomJsonFixture() {
        String fixtureJson = """
                [
                  {
                    "Code": "01",
                    "FullName": "Thành phố Hà Nội",
                    "PostalCodePrefix": "10",
                    "Wards": [
                      {"Code": "00004", "FullName": "Phường Ba Đình", "ProvinceCode": "01", "PostalCode": "11120"},
                      {"Code": "00008", "FullName": "Phường Ngọc Hà", "ProvinceCode": "01"}
                    ]
                  },
                  {
                    "Code": "79",
                    "FullName": "Thành phố Hồ Chí Minh",
                    "Wards": [
                      {"Code": "26737", "FullName": "Phường Tân Định", "ProvinceCode": "79"}
                    ]
                  }
                ]
                """;

        AdministrativeUnitCatalog catalog = AdministrativeUnitCatalog.fromJson(objectMapper, fixtureJson);

        assertThat(catalog.provinceCount()).isEqualTo(2);
        assertThat(catalog.wardCount()).isEqualTo(3);
        assertThat(catalog.findProvince(" 01 "))
                .contains(new AdministrativeUnitCatalog.ProvinceUnit("01", "Thành phố Hà Nội"));
        assertThat(catalog.findWardsByProvince("01"))
                .contains(List.of(
                        new AdministrativeUnitCatalog.WardUnit("00004", "Phường Ba Đình", "01"),
                        new AdministrativeUnitCatalog.WardUnit("00008", "Phường Ngọc Hà", "01")));
        assertThat(catalog.findWardInProvince("79", "00004")).isEmpty();
        assertThat(catalog.findWardInProvince("79", "26737")).isPresent();
    }

    @Test
    @DisplayName("Rejects inconsistent ward ProvinceCode during catalog load")
    void rejectsInconsistentWardProvinceCode() {
        String invalidJson = """
                [
                  {
                    "Code": "01",
                    "FullName": "Thành phố Hà Nội",
                    "Wards": [
                      {"Code": "00004", "FullName": "Phường Ba Đình", "ProvinceCode": "79"}
                    ]
                  }
                ]
                """;

        assertThatThrownBy(() -> AdministrativeUnitCatalog.fromJson(objectMapper, invalidJson))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("00004");
    }
}
