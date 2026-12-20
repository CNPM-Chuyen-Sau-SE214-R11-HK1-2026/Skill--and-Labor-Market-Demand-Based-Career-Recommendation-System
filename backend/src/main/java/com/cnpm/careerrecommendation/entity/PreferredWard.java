package com.cnpm.careerrecommendation.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.util.Objects;

/**
 * Embeddable value object representing a candidate's preferred ward/commune
 * stored in the {@code candidate_preferred_wards} table.
 */
@Embeddable
public class PreferredWard {

    @Column(name = "ward_code", nullable = false, length = 10)
    private String wardCode;

    @Column(name = "ward_name", nullable = false, length = 150)
    private String wardName;

    public PreferredWard() {
    }

    public PreferredWard(String wardCode, String wardName) {
        this.wardCode = wardCode;
        this.wardName = wardName;
    }

    public String getWardCode() {
        return wardCode;
    }

    public void setWardCode(String wardCode) {
        this.wardCode = wardCode;
    }

    public String getWardName() {
        return wardName;
    }

    public void setWardName(String wardName) {
        this.wardName = wardName;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) {
            return true;
        }
        if (!(o instanceof PreferredWard that)) {
            return false;
        }
        return Objects.equals(wardCode, that.wardCode)
                && Objects.equals(wardName, that.wardName);
    }

    @Override
    public int hashCode() {
        return Objects.hash(wardCode, wardName);
    }
}
