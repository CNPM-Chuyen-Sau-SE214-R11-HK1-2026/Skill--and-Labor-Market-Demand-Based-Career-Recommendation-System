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
