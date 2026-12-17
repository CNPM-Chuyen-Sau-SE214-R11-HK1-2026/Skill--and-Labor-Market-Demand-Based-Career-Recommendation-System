import type { WorkMode } from '../types/profile.types';
import { validateExperienceYears } from './experienceValidation';

export const MAX_HEADLINE_LENGTH = 255;
export const MAX_LOCATION_LENGTH = 100;
export const MAX_INDUSTRY_LENGTH = 100;
export const MAX_SALARY_AMOUNT = 9_999_999_999.99;
export const SALARY_RANGE_ERROR =
  'Mức lương tối đa phải lớn hơn hoặc bằng mức lương tối thiểu.';

const SALARY_DECIMAL_PATTERN = /^\d+(?:\.\d{1,2})?$/;

export interface ProfileFormValues {
  headline: string;
  yearsOfExperience: string;
  expectedSalaryMin: string;
  expectedSalaryMax: string;
  preferredLocation: string;
  workMode: WorkMode;
  targetIndustry: string;
}

export type ProfileFieldErrors = Partial<Record<keyof ProfileFormValues, string>>;

function validateSalaryField(
  trimmed: string,
  label: 'tối thiểu' | 'tối đa'
): { value: number | null; error: string | null } {
  if (trimmed === '') {
    return { value: null, error: null };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return {
      value: parsed,
      error: `Mức lương ${label} phải lớn hơn hoặc bằng 0.`,
    };
  }

  // Reject > 2 decimals and scientific notation (e.g. 1e-3, 15000000.123) to match @Digits(10, 2)
  if (!SALARY_DECIMAL_PATTERN.test(trimmed)) {
    return {
      value: parsed,
      error: `Mức lương ${label} chỉ được có tối đa 2 chữ số thập phân.`,
    };
  }

  if (parsed > MAX_SALARY_AMOUNT) {
    return {
      value: parsed,
      error: `Mức lương ${label} vượt quá giới hạn cho phép.`,
    };
  }

  return { value: parsed, error: null };
}

/**
 * Validates candidate profile form fields against backend DTO limits and cross-field salary constraints.
 */
export function validateProfileFormValues(values: ProfileFormValues): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {};

  if (values.headline.trim().length > MAX_HEADLINE_LENGTH) {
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

  if (values.preferredLocation.trim().length > MAX_LOCATION_LENGTH) {
    errors.preferredLocation = `Địa điểm làm việc ưu tiên không được vượt quá ${MAX_LOCATION_LENGTH} ký tự.`;
  }

  if (values.targetIndustry.trim().length > MAX_INDUSTRY_LENGTH) {
    errors.targetIndustry = `Ngành nghề mục tiêu không được vượt quá ${MAX_INDUSTRY_LENGTH} ký tự.`;
  }

  return errors;
}
