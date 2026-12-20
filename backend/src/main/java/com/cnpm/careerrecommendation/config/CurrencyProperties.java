package com.cnpm.careerrecommendation.config;

import java.math.BigDecimal;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * Currency conversion configuration properties bound from {@code app.currency}.
 */
@Configuration
@ConfigurationProperties(prefix = "app.currency")
public class CurrencyProperties {

    public static final BigDecimal DEFAULT_USD_TO_VND = new BigDecimal("26000");

    private BigDecimal usdToVnd = DEFAULT_USD_TO_VND;

    public BigDecimal getUsdToVnd() {
        return usdToVnd;
    }

    public void setUsdToVnd(BigDecimal usdToVnd) {
        this.usdToVnd = (usdToVnd != null && usdToVnd.signum() > 0) ? usdToVnd : DEFAULT_USD_TO_VND;
    }
}
