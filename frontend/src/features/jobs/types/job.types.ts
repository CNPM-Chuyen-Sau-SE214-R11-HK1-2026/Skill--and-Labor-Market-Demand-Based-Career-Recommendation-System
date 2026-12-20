export type WorkMode = 'REMOTE' | 'HYBRID' | 'ONSITE';
export type ExperienceLevel = 'INTERN' | 'FRESHER' | 'JUNIOR' | 'MID' | 'SENIOR' | 'LEAD';
export type JobLifecycleStatus = 'OPEN' | 'CLOSED';
export type JobRecommendationStatus =
  | 'SUCCESS'
  | 'NO_ACTIVE_JOBS'
  | 'NO_MATCH'
  | 'INSUFFICIENT_PROFILE';

export interface JobSkill {
  skillId: number;
  code: string;
  name: string;
  required: boolean;
}

export interface JobSummary {
  id: number;
  title: string;
  companyId: number;
  companyName: string;
  companyIndustry: string | null;
  occupationId: number | null;
  occupationTitle: string | null;
  location: string | null;
  workMode: WorkMode;
  experienceLevel: ExperienceLevel | null;
  salaryMin: number | null;
  salaryMax: number | null;
  applicationDeadline: string | null;
  skills: JobSkill[];
  demo: boolean;
  createdAt: string | null;
}

export interface PublicCompanyDetail {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  location: string | null;
  description: string | null;
  demo: boolean;
}

export interface JobDetail {
  id: number;
  title: string;
  occupationId: number | null;
  occupationCode: string | null;
  occupationTitle: string | null;
  location: string | null;
  workMode: WorkMode;
  experienceLevel: ExperienceLevel | null;
  salaryMin: number | null;
  salaryMax: number | null;
  description: string | null;
  requirements: string | null;
  benefits: string | null;
  applicationDeadline: string | null;
  skills: JobSkill[];
  company: PublicCompanyDetail;
  demo: boolean;
  createdAt: string | null;
}

export interface OccupationFilterOption {
  id: number;
  code: string;
  title: string;
}

export interface CompanyFilterOption {
  id: number;
  name: string;
  industry: string | null;
}

export interface JobFilterOptions {
  occupations: OccupationFilterOption[];
  companies: CompanyFilterOption[];
  industries: string[];
  locations: string[];
  workModes: WorkMode[];
  experienceLevels: ExperienceLevel[];
}

export interface JobSearchFilters {
  keyword?: string;
  occupationId?: number;
  companyId?: number;
  industry?: string;
  location?: string;
  workMode?: WorkMode;
  experienceLevel?: ExperienceLevel;
  salaryMin?: number;
  salaryMax?: number;
  page?: number;
  size?: number;
}

export interface JobRecommendationBreakdown {
  skillMatchPct: number;
  occupationAlignPct: number;
  preferenceMatchPct: number;
  formula: string;
  skillCapApplied: boolean;
}

export interface JobRecommendationItem {
  rank: number;
  jobId: number;
  title: string;
  companyId: number;
  companyName: string;
  companyIndustry: string | null;
  occupationId: number | null;
  occupationTitle: string | null;
  location: string | null;
  workMode: WorkMode;
  experienceLevel: ExperienceLevel | null;
  salaryMin: number | null;
  salaryMax: number | null;
  applicationDeadline: string | null;
  demo: boolean;
  createdAt: string | null;
  finalScore: number;
  scoreBreakdown: JobRecommendationBreakdown;
  matchedSkills: JobSkill[];
  missingSkills: JobSkill[];
  contributingCriteria: string[];
  unmatchedOrMissingNotes: string[];
}

export interface JobRecommendationListResponse {
  status: JobRecommendationStatus;
  message: string;
  items: JobRecommendationItem[];
}

export interface SavedJobItem {
  jobId: number;
  available: boolean;
  savedAt: string;
  title?: string;
  companyId?: number;
  companyName?: string;
  location?: string | null;
  workMode?: WorkMode;
  experienceLevel?: ExperienceLevel | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  applicationDeadline?: string | null;
  occupationId?: number | null;
  occupationTitle?: string | null;
  demo?: boolean;
}
