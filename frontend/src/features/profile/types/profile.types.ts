/**
 * Types & DTOs for Candidate Profile & Personal Skills feature.
 * Aligned with docs/api/profile.md and docs/api/taxonomy.md.
 */

export type ProficiencyLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';

export type WorkMode = 'REMOTE' | 'HYBRID' | 'ONSITE';

export type SalaryCurrency = 'VND' | 'USD';

export type SalaryPeriod = 'MONTH' | 'YEAR';

export interface PreferredWard {
  code: string;
  name: string;
}

export interface VnAdminWard {
  Code: string;
  FullName: string;
  ProvinceCode: string;
  PostalCode?: string;
}

export interface VnAdminProvince {
  Code: string;
  FullName: string;
  PostalCodePrefix?: string;
  Wards: VnAdminWard[];
}

export interface IndustryOccupationOption {
  id: number;
  title: string;
  groupName: string | null;
}

export interface IndustryOccupationsGroup {
  industry: string;
  occupations: IndustryOccupationOption[];
}

export type RecommendationPriority = 'BALANCED' | 'SKILL_MATCH' | 'MARKET_DEMAND' | 'SALARY';

export type ProfileEntryType =
  | 'EDUCATION'
  | 'CERTIFICATION'
  | 'EXPERIENCE'
  | 'PROJECT'
  | 'ACHIEVEMENT';

export interface CandidateProfile {
  id: number;
  userId: number;
  headline: string | null;
  yearsOfExperience: number;
  expectedSalaryMin: number | null;
  expectedSalaryMax: number | null;
  salaryCurrency?: SalaryCurrency;
  salaryPeriod?: SalaryPeriod;
  preferredLocation: string | null;
  preferredProvinceCode?: string | null;
  preferredWards?: PreferredWard[];
  workMode: WorkMode;
  targetIndustry: string | null;
  targetOccupationIds?: number[];
  careerGoal?: string | null;
  recommendationPriority?: RecommendationPriority;
  skillsCount: number;
  updatedAt: string;
}

export interface UpdateCandidateProfileRequest {
  headline?: string | null;
  yearsOfExperience?: number | null;
  expectedSalaryMin?: number | null;
  expectedSalaryMax?: number | null;
  salaryCurrency?: SalaryCurrency | null;
  salaryPeriod?: SalaryPeriod | null;
  preferredLocation?: string | null;
  preferredProvinceCode?: string | null;
  preferredWards?: PreferredWard[] | null;
  workMode?: WorkMode | null;
  targetIndustry?: string | null;
  targetOccupationIds?: number[] | null;
  careerGoal?: string | null;
  recommendationPriority?: RecommendationPriority | null;
}

export interface ProfileEntry {
  id: number;
  entryType: ProfileEntryType;
  title: string;
  organization: string | null;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  current: boolean;
  description: string | null;
  credentialUrl: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ProfileEntryRequest {
  entryType: ProfileEntryType;
  title: string;
  organization?: string | null;
  location?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  current?: boolean;
  description?: string | null;
  credentialUrl?: string | null;
}

export interface ExtractedSkillSuggestion {
  skillId: number;
  skillCode: string;
  skillName: string;
  categoryName: string | null;
  matchedText: string;
  alreadyAdded: boolean;
  suggestedProficiency: ProficiencyLevel;
}

export interface CvExtractionResponse {
  sourceType: 'FILE' | 'TEXT';
  fileName: string | null;
  extractedCharCount: number;
  matchedSkills: ExtractedSkillSuggestion[];
  unmatchedTerms: string[];
  privacyNotice: string;
}

export interface CvConfirmSkillItem {
  skillId: number;
  proficiencyLevel: ProficiencyLevel;
  yearsExperience: number;
}

export interface CvConfirmResponse {
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
  skills: CandidateSkill[];
}

export interface CandidateSkill {
  skillId: number;
  skillCode: string;
  skillName: string;
  categoryName: string;
  proficiencyLevel: ProficiencyLevel;
  yearsExperience: number;
  verified: boolean;
}

export interface AddCandidateSkillRequest {
  skillId: number;
  proficiencyLevel: ProficiencyLevel;
  yearsExperience?: number | null;
}

export interface AddCandidateSkillResponse {
  skillId: number;
  skillName: string;
  proficiencyLevel: ProficiencyLevel;
  yearsExperience: number;
  createdAt: string;
}

export interface UpdateCandidateSkillRequest {
  proficiencyLevel?: ProficiencyLevel | null;
  yearsExperience?: number | null;
}

export interface SkillCatalogItem {
  id: number;
  code: string;
  name: string;
  categoryName: string;
  standardSource: string;
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}

export type ExperiencePresetValue = '0' | '0.5' | '1' | '2' | '3' | '4' | '5' | 'CUSTOM';

export const EXPERIENCE_PRESET_OPTIONS: ReadonlyArray<{
  value: ExperiencePresetValue;
  label: string;
}> = [
  { value: '0', label: 'Chưa có kinh nghiệm' },
  { value: '0.5', label: 'Dưới 1 năm' },
  { value: '1', label: '1 năm' },
  { value: '2', label: '2 năm' },
  { value: '3', label: '3 năm' },
  { value: '4', label: '4 năm' },
  { value: '5', label: '5 năm' },
  { value: 'CUSTOM', label: 'Trên 5 năm (tự nhập)' },
];

export const SALARY_CURRENCY_OPTIONS: ReadonlyArray<{
  value: SalaryCurrency;
  label: string;
}> = [
  { value: 'VND', label: 'VNĐ' },
  { value: 'USD', label: 'USD ($)' },
];

export const SALARY_PERIOD_OPTIONS: ReadonlyArray<{
  value: SalaryPeriod;
  label: string;
}> = [
  { value: 'MONTH', label: 'Theo tháng' },
  { value: 'YEAR', label: 'Theo năm' },
];

export const PROFICIENCY_LEVEL_OPTIONS: ReadonlyArray<{
  value: ProficiencyLevel;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    value: 'BEGINNER',
    label: 'Cơ bản',
    shortLabel: 'Cơ bản',
    description: 'Thường tương ứng khoảng dưới 1 năm làm quen hoặc thực hành cơ bản',
  },
  {
    value: 'INTERMEDIATE',
    label: 'Trung cấp',
    shortLabel: 'Trung cấp',
    description: 'Thường tương ứng khoảng 1 đến 3 năm sử dụng trong dự án thực tế',
  },
  {
    value: 'ADVANCED',
    label: 'Nâng cao',
    shortLabel: 'Nâng cao',
    description: 'Thường tương ứng khoảng 3 đến 5 năm làm chủ công nghệ và tối ưu hệ thống',
  },
  {
    value: 'EXPERT',
    label: 'Chuyên gia',
    shortLabel: 'Chuyên gia',
    description: 'Thường tương ứng khoảng trên 5 năm kinh nghiệm chuyên sâu, dẫn dắt kỹ thuật',
  },
];

export const WORK_MODE_OPTIONS: ReadonlyArray<{
  value: WorkMode;
  label: string;
}> = [
  { value: 'HYBRID', label: 'Linh hoạt (Hybrid)' },
  { value: 'REMOTE', label: 'Làm việc từ xa' },
  { value: 'ONSITE', label: 'Tại văn phòng' },
];

export const RECOMMENDATION_PRIORITY_OPTIONS: ReadonlyArray<{
  value: RecommendationPriority;
  label: string;
}> = [
  { value: 'BALANCED', label: 'Cân bằng (Kỹ năng + Thị trường + Thu nhập)' },
  { value: 'SKILL_MATCH', label: 'Ưu tiên mức độ phù hợp kỹ năng' },
  { value: 'MARKET_DEMAND', label: 'Ưu tiên nhu cầu thị trường cao' },
  { value: 'SALARY', label: 'Ưu tiên mức thu nhập kỳ vọng' },
];

export const PROFILE_ENTRY_TYPE_OPTIONS: ReadonlyArray<{
  value: ProfileEntryType;
  label: string;
}> = [
  { value: 'EDUCATION', label: 'Học vấn' },
  { value: 'EXPERIENCE', label: 'Kinh nghiệm làm việc' },
  { value: 'CERTIFICATION', label: 'Chứng chỉ' },
  { value: 'PROJECT', label: 'Dự án' },
  { value: 'ACHIEVEMENT', label: 'Thành tựu' },
];
