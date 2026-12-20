import type { MarketEvidence } from '../../../types/marketEvidence';
/**
 * Types & DTOs for Career Recommendations and Skill Gap Diagnostic.
 * Aligned with backend W3-T1 DTOs (RecommendationResponse, ScoreBreakdownResponse,
 * SkillGapResponse, MatchedSkillResponse, MissingSkillResponse) and docs/api/api-contract.md section 2.4.
 */

export interface ScoreBreakdown {
  skillMatchPct: number;
  demandScore: number;
  preferenceMatchPct: number;
  formula?: string | null;
}

export interface CareerRecommendationItem {
  rank: number;
  occupationId: number;
  occupationCode?: string | null;
  occupationTitle: string;
  groupName?: string | null;
  finalScore: number;
  scoreBreakdown: ScoreBreakdown;
  marketEvidence?: MarketEvidence | null;
  marketGrowth?: string | null;
  matchedSkillsCount?: number | null;
  totalRequiredSkillsCount?: number | null;
  explanation?: string | null;
}

export type SkillImportance = 'HIGH' | 'MEDIUM' | 'LOW' | (string & {});

export type SkillGapPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | (string & {});

export interface MatchedSkillItem {
  skillId: number;
  name: string;
  userProficiency?: string | null;
  requiredImportance?: SkillImportance | null;
  importanceWeight?: number | null;
  recommendationNote?: string | null;
}

export interface MissingSkillItem {
  skillId: number;
  name: string;
  requiredImportance?: SkillImportance | null;
  importanceWeight?: number | null;
  priority?: SkillGapPriority | null;
  recommendationNote?: string | null;
}

export interface SkillGapDiagnostic {
  occupationId: number;
  occupationTitle: string;
  matchPercentage: number;
  matchedSkills: MatchedSkillItem[];
  missingEssentialSkills: MissingSkillItem[];
  missingOptionalSkills: MissingSkillItem[];
}

/**
 * Market indicator (LMI) attached to a compared occupation.
 * Mirrors CareerComparisonResponse.LmiResponse (W5-T1). Nullable source
 * metrics stay null; a zero posting count remains 0. `lmi === null` means
 * no market data exists — the neutral demandScore of 50 is NOT market data.
 */
export interface CareerComparisonLmi {
  region: string;
  demandScore: number | null;
  growthRatePct: number | null;
  openJobPostingsCount: number | null;
  snapshotDate: string;
  marketEvidence?: MarketEvidence | null;
}

/**
 * Reference salary for a compared occupation.
 * Mirrors CareerComparisonResponse.SalaryResponse (W5-T1). `entry`/`mid`
 * may be null (never substitute 0); no pay period is asserted by the backend.
 */
export interface CareerComparisonSalary {
  entry: number | null;
  mid: number | null;
  currency: string;
}

/**
 * One occupation row of GET /recommendations/compare (FR-18, W5-T1).
 * The backend returns the array in exactly the requested occupationIds
 * order (not score order) and never writes recommendation_logs.
 * `finalScore` is the composite [0,100] score, NOT the skill-match rate.
 */
export interface CareerComparisonItem {
  occupationId: number;
  occupationCode?: string | null;
  occupationTitle: string;
  groupName?: string | null;
  finalScore: number;
  scoreBreakdown: ScoreBreakdown;
  matchPercentage: number;
  matchedSkills: MatchedSkillItem[];
  missingEssentialSkills: MissingSkillItem[];
  missingOptionalSkills: MissingSkillItem[];
  lmi: CareerComparisonLmi | null;
  salary: CareerComparisonSalary;
}
