package com.cnpm.careerrecommendation.module.recommendation.service;

import com.cnpm.careerrecommendation.config.CurrencyProperties;
import com.cnpm.careerrecommendation.entity.CandidateProfile;
import java.math.BigDecimal;
import java.math.RoundingMode;
import org.springframework.stereotype.Component;

/**
 * Normalizes candidate salary expectations into monthly VND so they can be compared
 * consistently against occupation salary benchmarks stored in monthly VND.
 */
@Component
public class SalaryNormalizer {

    private static final BigDecimal MONTHS_PER_YEAR = BigDecimal.valueOf(12);
    private static final int NORMALIZATION_SCALE = 2;

    private final CurrencyProperties currencyProperties;

    public SalaryNormalizer(CurrencyProperties currencyProperties) {
        this.currencyProperties = currencyProperties;
    }

    public BigDecimal toMonthlyVnd(BigDecimal amount, String currency, String period) {
        if (amount == null) {
            return null;
        }
        BigDecimal normalized = amount;
        if (currency != null
                && CandidateProfile.SALARY_CURRENCY_USD.equalsIgnoreCase(currency.trim())) {
            normalized = normalized.multiply(currencyProperties.getUsdToVnd());
        }
        if (period != null
                && CandidateProfile.SALARY_PERIOD_YEAR.equalsIgnoreCase(period.trim())) {
            normalized = normalized.divide(MONTHS_PER_YEAR, NORMALIZATION_SCALE, RoundingMode.HALF_UP);
        }
        return normalized;
    }
}
