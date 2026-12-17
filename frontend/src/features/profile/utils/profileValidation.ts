import type { WorkMode } from '../types/profile.types';
import { validateExperienceYears } from './experienceValidation';

export const MAX_HEADLINE_LENGTH = 255;
export const MAX_LOCATION_LENGTH = 100;
export const MAX_INDUSTRY_LENGTH = 100;
export const MAX_SALARY_AMOUNT = 9_999_999_999.99;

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

  const minTrimmed = values.expectedSalaryMin.trim();
  const maxTrimmed = values.expectedSalaryMax.trim();
  const parsedMin = minTrimmed === '' ? null : Number(minTrimmed);
  const parsedMax = maxTrimmed === '' ? null : Number(maxTrimmed);

  if (parsedMin !== null) {
    if (!Number.isFinite(parsedMin) || parsedMin < 0) {
      errors.expectedSalaryMin = 'Mức lương tối thiểu phải lớn hơn hoặc bằng 0.';
    } else if (parsedMin > MAX_SALARY_AMOUNT) {
      errors.expectedSalaryMin = 'Mức lương tối thiểu vượt quá giới hạn cho phép.';
    }
  }

  if (parsedMax !== null) {
    if (!Number.isFinite(parsedMax) || parsedMax < 0) {
      errors.expectedSalaryMax = 'Mức lương tối đa phải lớn hơn hoặc bằng 0.';
    } else if (parsedMax > MAX_SALARY_AMOUNT) {
      errors.expectedSalaryMax = 'Mức lương tối đa vượt quá giới hạn cho phép.';
    }
  }

  if (
    parsedMin !== null &&
    parsedMax !== null &&
    !errors.expectedSalaryMin &&
    !errors.expectedSalaryMax &&
    parsedMin > parsedMax
  ) {
    errors.expectedSalaryMax =
      'Mức lương tối đa phải lớn hơn hoặc bằng mức lương tối thiểu.';
  }

  if (values.preferredLocation.trim().length > MAX_LOCATION_LENGTH) {
    errors.preferredLocation = `Địa điểm làm việc ưu tiên không được vượt quá ${MAX_LOCATION_LENGTH} ký tự.`;
  }

  if (values.targetIndustry.trim().length > MAX_INDUSTRY_LENGTH) {
    errors.targetIndustry = `Ngành nghề mục tiêu không được vượt quá ${MAX_INDUSTRY_LENGTH} ký tự.`;
  }

  return errors;
}
