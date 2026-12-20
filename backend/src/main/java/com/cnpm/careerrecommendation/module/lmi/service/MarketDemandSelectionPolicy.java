package com.cnpm.careerrecommendation.module.lmi.service;

import com.cnpm.careerrecommendation.entity.CandidateProfile;
import com.cnpm.careerrecommendation.entity.MarketDemandIndicator;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Shared Spring policy controlling whether fresh sampled labor-market demand indicators are
 * eligible when selecting a candidate's {@link MarketDemandIndicator}. Ensures all candidate-facing
 * services (recommendations, comparisons, saved occupations) evaluate the same indicator for a
 * given candidate and occupation.
 */
@Component
public class MarketDemandSelectionPolicy {

  private final boolean sampledDemandEnabled;

  public MarketDemandSelectionPolicy(
      @Value("${CAREERREC_RECOMMENDATION_SAMPLE_ENABLED:false}") boolean sampledDemandEnabled) {
    this.sampledDemandEnabled = sampledDemandEnabled;
  }

  public MarketDemandIndicator select(
      CandidateProfile profile, List<MarketDemandIndicator> indicators) {
    return MarketDemandIndicatorSelector.select(profile, indicators, sampledDemandEnabled);
  }

  public boolean isSampledDemandEnabled() {
    return sampledDemandEnabled;
  }
}
