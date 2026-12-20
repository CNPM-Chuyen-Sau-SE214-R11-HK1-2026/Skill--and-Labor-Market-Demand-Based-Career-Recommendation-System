import type {
  ExperiencePresetValue,
  PreferredWard,
  SalaryCurrency,
  SalaryPeriod,
  RecommendationPriority,
  UpdateCandidateProfileRequest,
  WorkMode,
} from '../types/profile.types';
import { MAX_EXPERIENCE_YEARS, validateExperienceYears } from './experienceValidation';

export const MAX_HEADLINE_LENGTH = 255;
export const MAX_LOCATION_LENGTH = 100;
export const MAX_PROVINCE_CODE_LENGTH = 10;
export const MAX_INDUSTRY_LENGTH = 100;
export const MAX_PREFERRED_WARDS = 20;
export const MAX_TARGET_OCCUPATIONS = 10;
export const CUSTOM_EXPERIENCE_MIN = 6;
export const MAX_CAREER_GOAL_LENGTH = 1000;
export const MAX_SALARY_AMOUNT = 9_999_999_999.99;
export const SALARY_RANGE_ERROR =
  'Mức lương tối đa phải lớn hơn hoặc bằng mức lương tối thiểu.';

const PLAIN_DECIMAL_PATTERN = /^\d+(?:\.\d+)?$/;
const SALARY_DECIMAL_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const INTEGER_PATTERN = /^\d+$/;
const PRESET_YEARS_SET = new Set<string>(['0', '0.5', '1', '2', '3', '4', '5']);

const VND_MONTH_STEP = 500_000;
const VND_YEAR_STEP = 5_000_000;
const USD_STEP = 100;

export interface ProfileFormValues {
  headline: string;
  yearsOfExperience: string;
  expectedSalaryMin: string;
  expectedSalaryMax: string;
  salaryCurrency?: SalaryCurrency;
  salaryPeriod?: SalaryPeriod;
  preferredLocation: string;
  preferredProvinceCode?: string;
  preferredWards?: PreferredWard[];
  workMode: WorkMode;
  targetIndustry: string;
  targetOccupationIds?: number[];
  careerGoal?: string;
  recommendationPriority?: RecommendationPriority;
}

export type ProfileFieldErrors = Partial<Record<keyof ProfileFormValues, string>>;

export interface ProfileValidationOptions {
  requireCustomExperienceInteger?: boolean;
  preservedLegacyYears?: string | null;
}

export interface ProfileValidationResult {
  errors: ProfileFieldErrors;
  parsed: UpdateCandidateProfileRequest | null;
}

export interface ExperienceResolution {
  preset: ExperiencePresetValue;
  isLegacyFractional: boolean;
}

export interface SalaryPeriodConversionResult {
  expectedSalaryMin: string;
  expectedSalaryMax: string;
  converted: boolean;
}

export interface SalaryCurrencySwitchResult {
  expectedSalaryMin: string;
  expectedSalaryMax: string;
  cleared: boolean;
}

export interface NormalizedProfileFormValues {
  headline: string;
  yearsOfExperience: number | string;
  expectedSalaryMin: number | string | null;
  expectedSalaryMax: number | string | null;
  salaryCurrency: SalaryCurrency;
  salaryPeriod: SalaryPeriod;
  preferredLocation: string;
  preferredProvinceCode: string;
  preferredWardCodes: string[];
  workMode: WorkMode;
  targetIndustry: string;
  targetOccupationIds: number[];
  careerGoal: string;
  recommendationPriority: RecommendationPriority;
}

/**
 * Strips Vietnamese diacritics and lowercases text for accent-insensitive search.
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}

export function getSalaryStep(currency: SalaryCurrency, period: SalaryPeriod): number {
  if (currency === 'USD') {
    return USD_STEP;
  }
  return period === 'YEAR' ? VND_YEAR_STEP : VND_MONTH_STEP;
}

export function formatSalaryDisplay(canonicalValue: string, currency: SalaryCurrency): string {
  const trimmed = canonicalValue.trim();
  if (!trimmed) {
    return '';
  }
  if (!/^\d*(?:\.\d*)?$/.test(trimmed)) {
    return canonicalValue;
  }

  const thousandSep = currency === 'USD' ? ',' : '.';
  const decimalSep = currency === 'USD' ? '.' : ',';
  const hasDecimal = trimmed.includes('.');
  const [rawIntPart, rawFracPart = ''] = trimmed.split('.');
  const normalizedInt = rawIntPart.replace(/^0+(?=\d)/, '');
  const formattedInt = normalizedInt.replace(/\B(?=(\d{3})+(?!\d))/g, thousandSep);

  return hasDecimal ? `${formattedInt}${decimalSep}${rawFracPart}` : formattedInt;
}

export function parseSalaryDisplay(displayValue: string, currency: SalaryCurrency): string {
  const stripped = displayValue.replace(/\s+/g, '');
  if (!stripped) {
    return '';
  }

  const normalized =
    currency === 'USD'
      ? stripped.replace(/,/g, '')
      : stripped.replace(/\./g, '').replace(/,/g, '.');

  return normalized;
}

export function stepSalaryValue(
  currentCanonical: string,
  direction: 1 | -1,
  currency: SalaryCurrency,
  period: SalaryPeriod
): string {
  const step = getSalaryStep(currency, period);
  const trimmed = currentCanonical.trim();
  const parsed = trimmed === '' ? 0 : Number(trimmed);
  const base = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  const next = Math.max(0, Math.min(MAX_SALARY_AMOUNT, Math.round((base + direction * step) * 100) / 100));
  return String(next);
}

function convertSingleSalaryForPeriod(
  raw: string,
  fromPeriod: SalaryPeriod,
  toPeriod: SalaryPeriod,
  currency: SalaryCurrency
): { value: string; converted: boolean } {
  const trimmed = raw.trim();
  if (!trimmed || fromPeriod === toPeriod) {
    return { value: raw, converted: false };
  }
  if (!PLAIN_DECIMAL_PATTERN.test(trimmed)) {
    return { value: raw, converted: false };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { value: raw, converted: false };
  }

  let nextAmount: number;
  if (fromPeriod === 'MONTH' && toPeriod === 'YEAR') {
    nextAmount = Math.round(parsed * 12 * 100) / 100;
  } else {
    const targetStep = getSalaryStep(currency, toPeriod);
    nextAmount = Math.round(parsed / 12 / targetStep) * targetStep;
  }

  const clamped = Math.max(0, Math.min(MAX_SALARY_AMOUNT, nextAmount));
  return { value: String(clamped), converted: true };
}

/**
 * Converts entered salary amounts when switching between monthly and yearly salary periods:
 * - MONTH -> YEAR multiplies by 12
 * - YEAR -> MONTH divides by 12 and rounds to the target currency's monthly step
 */
export function convertSalaryForPeriodChange(
  minRaw: string,
  maxRaw: string,
  fromPeriod: SalaryPeriod,
  toPeriod: SalaryPeriod,
  currency: SalaryCurrency
): SalaryPeriodConversionResult {
  if (fromPeriod === toPeriod) {
    return {
      expectedSalaryMin: minRaw,
      expectedSalaryMax: maxRaw,
      converted: false,
    };
  }

  const minConverted = convertSingleSalaryForPeriod(minRaw, fromPeriod, toPeriod, currency);
  const maxConverted = convertSingleSalaryForPeriod(maxRaw, fromPeriod, toPeriod, currency);

  return {
    expectedSalaryMin: minConverted.value,
    expectedSalaryMax: maxConverted.value,
    converted: minConverted.converted || maxConverted.converted,
  };
}

/**
 * Clears entered salary values when switching currencies (VND <-> USD) because
 * the frontend does not assume an exchange rate.
 */
export function resetSalaryForCurrencyChange(
  minRaw: string,
  maxRaw: string,
  fromCurrency: SalaryCurrency,
  toCurrency: SalaryCurrency
): SalaryCurrencySwitchResult {
  if (fromCurrency === toCurrency) {
    return {
      expectedSalaryMin: minRaw,
      expectedSalaryMax: maxRaw,
      cleared: false,
    };
  }

  const hasValue = minRaw.trim() !== '' || maxRaw.trim() !== '';
  if (!hasValue) {
    return {
      expectedSalaryMin: '',
      expectedSalaryMax: '',
      cleared: false,
    };
  }

  return {
    expectedSalaryMin: '',
    expectedSalaryMax: '',
    cleared: true,
  };
}

/**
 * Resolves a numeric string of years of experience into the matching preset or CUSTOM mode.
 * Legacy fractional values (e.g. 2.5 or 7.5) are preserved via CUSTOM without data loss.
 */
export function resolveExperienceSelection(rawYears: string): ExperienceResolution {
  const trimmed = rawYears.trim();
  if (trimmed === '') {
    return { preset: '0', isLegacyFractional: false };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return { preset: 'CUSTOM', isLegacyFractional: false };
  }

  const canonical = String(parsed);
  if (PRESET_YEARS_SET.has(canonical)) {
    return { preset: canonical as ExperiencePresetValue, isLegacyFractional: false };
  }

  if (Number.isInteger(parsed) && parsed >= CUSTOM_EXPERIENCE_MIN) {
    return { preset: 'CUSTOM', isLegacyFractional: false };
  }

  return { preset: 'CUSTOM', isLegacyFractional: true };
}

function normalizeComparableNumber(raw: string, emptyValue: number | null): number | string | null {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return emptyValue;
  }
  const parsed = Number(trimmed);
  if (Number.isFinite(parsed) && PLAIN_DECIMAL_PATTERN.test(trimmed)) {
    return parsed;
  }
  return trimmed;
}

/**
 * Normalizes profile form values for accurate dirty detection:
 * - Strings are trimmed
 * - Numbers are compared by numeric value (e.g. "3.0" === "3", "" === "0" for experience)
 * - Arrays are compared as order-independent sets
 */
export function normalizeProfileFormValues(values: ProfileFormValues): NormalizedProfileFormValues {
  const wardCodes = Array.from(
    new Set(
      (values.preferredWards ?? [])
        .map((ward) => ward.code.trim())
        .filter((code) => code.length > 0)
    )
  ).sort();

  const occupationIds = Array.from(
    new Set((values.targetOccupationIds ?? []).filter((id) => Number.isFinite(id)))
  ).sort((a, b) => a - b);

  return {
    headline: values.headline.trim(),
    yearsOfExperience: normalizeComparableNumber(values.yearsOfExperience, 0) ?? 0,
    expectedSalaryMin: normalizeComparableNumber(values.expectedSalaryMin, null),
    expectedSalaryMax: normalizeComparableNumber(values.expectedSalaryMax, null),
    salaryCurrency: values.salaryCurrency ?? 'VND',
    salaryPeriod: values.salaryPeriod ?? 'MONTH',
    preferredLocation: values.preferredLocation.trim(),
    preferredProvinceCode: (values.preferredProvinceCode ?? '').trim(),
    preferredWardCodes: wardCodes,
    workMode: values.workMode ?? 'HYBRID',
    targetIndustry: values.targetIndustry.trim(),
    targetOccupationIds: occupationIds,
    careerGoal: (values.careerGoal ?? '').trim(),
    recommendationPriority: values.recommendationPriority ?? 'BALANCED',
  };
}

export function areNormalizedProfileFormsEqual(
  a: ProfileFormValues,
  b: ProfileFormValues
): boolean {
  const normA = normalizeProfileFormValues(a);
  const normB = normalizeProfileFormValues(b);

  if (
    normA.headline !== normB.headline ||
    normA.yearsOfExperience !== normB.yearsOfExperience ||
    normA.expectedSalaryMin !== normB.expectedSalaryMin ||
    normA.expectedSalaryMax !== normB.expectedSalaryMax ||
    normA.salaryCurrency !== normB.salaryCurrency ||
    normA.salaryPeriod !== normB.salaryPeriod ||
    normA.preferredLocation !== normB.preferredLocation ||
    normA.preferredProvinceCode !== normB.preferredProvinceCode ||
    normA.workMode !== normB.workMode ||
    normA.targetIndustry !== normB.targetIndustry ||
    normA.careerGoal !== normB.careerGoal ||
    normA.recommendationPriority !== normB.recommendationPriority
  ) {
    return false;
  }

  if (normA.preferredWardCodes.length !== normB.preferredWardCodes.length) {
    return false;
  }
  for (let i = 0; i < normA.preferredWardCodes.length; i += 1) {
    if (normA.preferredWardCodes[i] !== normB.preferredWardCodes[i]) {
      return false;
    }
  }

  if (normA.targetOccupationIds.length !== normB.targetOccupationIds.length) {
    return false;
  }
  for (let i = 0; i < normA.targetOccupationIds.length; i += 1) {
    if (normA.targetOccupationIds[i] !== normB.targetOccupationIds[i]) {
      return false;
    }
  }

  return true;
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
 * Validates candidate profile form fields against backend DTO limits and cross-field constraints.
 * Returns both field errors and the parsed request payload when valid.
 */
export function validateProfileFormValues(
  values: ProfileFormValues,
  options?: ProfileValidationOptions
): ProfileValidationResult {
  const errors: ProfileFieldErrors = {};

  const trimmedHeadline = values.headline.trim();
  const trimmedLocation = values.preferredLocation.trim();
  const trimmedProvinceCode = (values.preferredProvinceCode ?? '').trim();
  const trimmedIndustry = values.targetIndustry.trim();
  const salaryCurrency: SalaryCurrency = values.salaryCurrency ?? 'VND';
  const salaryPeriod: SalaryPeriod = values.salaryPeriod ?? 'MONTH';
  const wards = (values.preferredWards ?? [])
    .map((ward) => ({ code: ward.code.trim(), name: ward.name.trim() }))
    .filter((ward) => ward.code.length > 0 && ward.name.length > 0);
  const occupationIds = Array.from(
    new Set((values.targetOccupationIds ?? []).filter((id) => Number.isInteger(id) && id > 0))
  );

  if (trimmedHeadline.length > MAX_HEADLINE_LENGTH) {
    errors.headline = `Tiêu đề nghề nghiệp không được vượt quá ${MAX_HEADLINE_LENGTH} ký tự.`;
  }

  const yearsTrimmed = values.yearsOfExperience.trim();
  const isPreservedLegacy =
    Boolean(options?.preservedLegacyYears) &&
    yearsTrimmed !== '' &&
    Number(yearsTrimmed) === Number(options?.preservedLegacyYears);

  let parsedYears = 0;
  if (options?.requireCustomExperienceInteger && !isPreservedLegacy) {
    if (yearsTrimmed === '' || !INTEGER_PATTERN.test(yearsTrimmed)) {
      errors.yearsOfExperience =
        'Khi chọn "Trên 5 năm (tự nhập)", vui lòng nhập số nguyên từ 6 trở lên.';
    } else {
      parsedYears = Number(yearsTrimmed);
      if (parsedYears < CUSTOM_EXPERIENCE_MIN) {
        errors.yearsOfExperience =
          'Khi chọn "Trên 5 năm (tự nhập)", số năm kinh nghiệm phải là số nguyên từ 6 trở lên.';
      } else if (parsedYears > Math.floor(MAX_EXPERIENCE_YEARS)) {
        errors.yearsOfExperience = `Số năm kinh nghiệm tối đa là ${Math.floor(MAX_EXPERIENCE_YEARS)} năm.`;
      }
    }
  } else {
    parsedYears = yearsTrimmed === '' ? 0 : Number(yearsTrimmed);
    const yearsError = validateExperienceYears(parsedYears);
    if (yearsError) {
      errors.yearsOfExperience = yearsError;
    }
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

  if (trimmedProvinceCode.length > MAX_PROVINCE_CODE_LENGTH) {
    errors.preferredProvinceCode = `Mã tỉnh/thành phố không được vượt quá ${MAX_PROVINCE_CODE_LENGTH} ký tự.`;
  }

  if (wards.length > MAX_PREFERRED_WARDS) {
    errors.preferredWards = `Chỉ được chọn tối đa ${MAX_PREFERRED_WARDS} phường/xã.`;
  } else if (wards.length > 0 && !trimmedProvinceCode) {
    errors.preferredWards = 'Vui lòng chọn tỉnh/thành phố trước khi chọn phường/xã.';
  }

  if (trimmedIndustry.length > MAX_INDUSTRY_LENGTH) {
    errors.targetIndustry = `Ngành nghề mục tiêu không được vượt quá ${MAX_INDUSTRY_LENGTH} ký tự.`;
  }

  if (occupationIds.length > MAX_TARGET_OCCUPATIONS) {
    errors.targetOccupationIds = `Chỉ được chọn tối đa ${MAX_TARGET_OCCUPATIONS} nghề mục tiêu.`;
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
      salaryCurrency,
      salaryPeriod,
      preferredLocation: trimmedLocation || null,
      preferredProvinceCode: trimmedProvinceCode || null,
      preferredWards: wards,
      workMode: values.workMode,
      targetIndustry: trimmedIndustry || null,
      targetOccupationIds: occupationIds,
      careerGoal: trimmedCareerGoal || null,
      recommendationPriority: values.recommendationPriority ?? 'BALANCED',
    },
  };
}
