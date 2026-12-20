import type {
  RecommendationPriority,
  UpdateCandidateProfileRequest,
  WorkMode,
} from '../types/profile.types';
import { validateExperienceYears } from './experienceValidation';

export const MAX_HEADLINE_LENGTH = 255;
export const MAX_LOCATION_LENGTH = 100;
export const MAX_INDUSTRY_LENGTH = 100;
export const MAX_CAREER_GOAL_LENGTH = 1000;
export const MAX_SALARY_AMOUNT = 9_999_999_999.99;
export const SALARY_RANGE_ERROR =
  'Mức lương tối đa phải lớn hơn hoặc bằng mức lương tối thiểu.';

const PLAIN_DECIMAL_PATTERN = /^\d+(?:\.\d+)?$/;
const SALARY_DECIMAL_PATTERN = /^\d+(?:\.\d{1,2})?$/;

export interface ProfileFormValues {
  headline: string;
  yearsOfExperience: string;
  expectedSalaryMin: string;
  expectedSalaryMax: string;
  preferredLocation: string;
  workMode: WorkMode;
  targetIndustry: string;
  careerGoal?: string;
  recommendationPriority?: RecommendationPriority;
}

export type ProfileFieldErrors = Partial<Record<keyof ProfileFormValues, string>>;

export interface ProfileValidationResult {
  errors: ProfileFieldErrors;
  parsed: UpdateCandidateProfileRequest | null;
}

function validateSalaryField(
  trimmed: string,
  label: 'tối thiểu' | 'tối đa'
): { value: number | null; error: string | null } {
  if (trimmed === '') {
    return { value: null, error: null };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return {
      value: null,
      error: `Mức lương ${label} phải là số hợp lệ, ví dụ 15000000 hoặc 15000000.50.`,
    };
  }

  if (parsed < 0) {
    return {
      value: null,
      error: `Mức lương ${label} phải lớn hơn hoặc bằng 0.`,
    };
  }

  // Reject malformed literals (e.g. .5, 1., 1e5, 1e-3, +100, 0x10, -0)
  if (!PLAIN_DECIMAL_PATTERN.test(trimmed)) {
    return {
      value: null,
      error: `Mức lương ${label} phải là số hợp lệ, ví dụ 15000000 hoặc 15000000.50.`,
    };
  }

  // Reject > 2 decimals to match @Digits(integer = 10, fraction = 2)
  if (!SALARY_DECIMAL_PATTERN.test(trimmed)) {
    return {
      value: null,
      error: `Mức lương ${label} chỉ được có tối đa 2 chữ số thập phân.`,
    };
  }

  if (parsed > MAX_SALARY_AMOUNT) {
    return {
      value: null,
      error: `Mức lương ${label} vượt quá giới hạn cho phép.`,
    };
  }

  return { value: parsed, error: null };
}

/**
 * Validates candidate profile form fields against backend DTO limits and cross-field salary constraints.
 * Returns both field errors and the parsed request payload when valid.
 */
export function validateProfileFormValues(values: ProfileFormValues): ProfileValidationResult {
  const errors: ProfileFieldErrors = {};

  const trimmedHeadline = values.headline.trim();
  const trimmedLocation = values.preferredLocation.trim();
  const trimmedIndustry = values.targetIndustry.trim();

  if (trimmedHeadline.length > MAX_HEADLINE_LENGTH) {
    errors.headline = `Tiêu đề nghề nghiệp không được vượt quá ${MAX_HEADLINE_LENGTH} ký tự.`;
  }

  const yearsTrimmed = values.yearsOfExperience.trim();
  const parsedYears = yearsTrimmed === '' ? 0 : Number(yearsTrimmed);
  const yearsError = validateExperienceYears(parsedYears);
  if (yearsError) {
    errors.yearsOfExperience = yearsError;
  }

  const minResult = validateSalaryField(values.expectedSalaryMin.trim(), 'tối thiểu');
  const maxResult = validateSalaryField(values.expectedSalaryMax.trim(), 'tối đa');

  if (minResult.error) {
    errors.expectedSalaryMin = minResult.error;
  }
  if (maxResult.error) {
    errors.expectedSalaryMax = maxResult.error;
  }

  if (
    minResult.value !== null &&
    maxResult.value !== null &&
    !errors.expectedSalaryMin &&
    !errors.expectedSalaryMax &&
    minResult.value > maxResult.value
  ) {
    errors.expectedSalaryMax = SALARY_RANGE_ERROR;
  }

  if (trimmedLocation.length > MAX_LOCATION_LENGTH) {
    errors.preferredLocation = `Địa điểm làm việc ưu tiên không được vượt quá ${MAX_LOCATION_LENGTH} ký tự.`;
  }

  if (trimmedIndustry.length > MAX_INDUSTRY_LENGTH) {
    errors.targetIndustry = `Ngành nghề mục tiêu không được vượt quá ${MAX_INDUSTRY_LENGTH} ký tự.`;
  }

  const trimmedCareerGoal = (values.careerGoal ?? '').trim();
  if (trimmedCareerGoal.length > MAX_CAREER_GOAL_LENGTH) {
    errors.careerGoal = `Mục tiêu nghề nghiệp không được vượt quá ${MAX_CAREER_GOAL_LENGTH} ký tự.`;
  }

  if (Object.keys(errors).length > 0) {
    return { errors, parsed: null };
  }

  return {
    errors,
    parsed: {
      headline: trimmedHeadline || null,
      yearsOfExperience: parsedYears,
      expectedSalaryMin: minResult.value,
      expectedSalaryMax: maxResult.value,
      preferredLocation: trimmedLocation || null,
      workMode: values.workMode,
      targetIndustry: trimmedIndustry || null,
      careerGoal: trimmedCareerGoal || null,
      recommendationPriority: values.recommendationPriority ?? 'BALANCED',
    },
  };
}
