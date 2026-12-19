import axios from 'axios';
import { apiClient } from '../../../api/client';
import type { ApiErrorResponse } from '../../../types/api';
import type {
  CareerComparisonItem,
  CareerComparisonLmi,
  CareerComparisonSalary,
  CareerRecommendationItem,
  MatchedSkillItem,
  MissingSkillItem,
  ScoreBreakdown,
  SkillGapDiagnostic,
} from '../types/recommendation.types';

export const DEFAULT_RECOMMENDATIONS_LIMIT = 10;

/**
 * Exact backend error code returned by RecommendationServiceImpl (W3-T1)
 * when a candidate requests recommendations without any declared skills.
 */
export const NO_SKILLS_DECLARED_ERROR_CODE = 'NO_SKILLS_DECLARED';

/**
 * Error codes of GET /recommendations/compare (W5-T1, FR-18).
 */
export const INVALID_PARAMETER_ERROR_CODE = 'INVALID_PARAMETER';
export const RESOURCE_NOT_FOUND_ERROR_CODE = 'RESOURCE_NOT_FOUND';

/**
 * The compare endpoint accepts 2 to 4 unique positive occupation IDs.
 */
export const COMPARE_MIN_OCCUPATIONS = 2;
export const COMPARE_MAX_OCCUPATIONS = 4;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isOptionalNullableNumber(value: unknown): boolean {
  return value === undefined || value === null || isFiniteNumber(value);
}

function isOptionalNullableString(value: unknown): boolean {
  return value === undefined || value === null || typeof value === 'string';
}

function isValidScoreBreakdown(value: unknown): value is ScoreBreakdown {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isFiniteNumber(value.skillMatchPct) &&
    isFiniteNumber(value.demandScore) &&
    isFiniteNumber(value.preferenceMatchPct) &&
    isOptionalNullableString(value.formula)
  );
}

function isValidRecommendationItem(value: unknown): value is CareerRecommendationItem {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isFiniteNumber(value.rank) &&
    isFiniteNumber(value.occupationId) &&
    typeof value.occupationTitle === 'string' &&
    isFiniteNumber(value.finalScore) &&
    isValidScoreBreakdown(value.scoreBreakdown) &&
    isOptionalNullableString(value.occupationCode) &&
    isOptionalNullableString(value.groupName) &&
    isOptionalNullableString(value.marketGrowth) &&
    isOptionalNullableNumber(value.matchedSkillsCount) &&
    isOptionalNullableNumber(value.totalRequiredSkillsCount) &&
    isOptionalNullableString(value.explanation)
  );
}

function isValidMatchedSkillItem(value: unknown): value is MatchedSkillItem {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isFiniteNumber(value.skillId) &&
    typeof value.name === 'string' &&
    isOptionalNullableString(value.userProficiency) &&
    isOptionalNullableString(value.requiredImportance) &&
    isOptionalNullableNumber(value.importanceWeight) &&
    isOptionalNullableString(value.recommendationNote)
  );
}

function isValidMissingSkillItem(value: unknown): value is MissingSkillItem {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isFiniteNumber(value.skillId) &&
    typeof value.name === 'string' &&
    isOptionalNullableString(value.requiredImportance) &&
    isOptionalNullableNumber(value.importanceWeight) &&
    isOptionalNullableString(value.priority) &&
    isOptionalNullableString(value.recommendationNote)
  );
}

function isValidSkillGapDiagnostic(value: unknown): value is SkillGapDiagnostic {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isFiniteNumber(value.occupationId) &&
    typeof value.occupationTitle === 'string' &&
    isFiniteNumber(value.matchPercentage) &&
    Array.isArray(value.matchedSkills) &&
    value.matchedSkills.every(isValidMatchedSkillItem) &&
    Array.isArray(value.missingEssentialSkills) &&
    value.missingEssentialSkills.every(isValidMissingSkillItem) &&
    Array.isArray(value.missingOptionalSkills) &&
    value.missingOptionalSkills.every(isValidMissingSkillItem)
  );
}

function isNullableFiniteNumber(value: unknown): boolean {
  return value === null || isFiniteNumber(value);
}

function isNullableSafeInteger(value: unknown): boolean {
  return value === null || (isFiniteNumber(value) && Number.isSafeInteger(value));
}

/** CareerComparisonResponse.LmiResponse: nullable metrics stay null, 0 stays 0. */
function isValidComparisonLmi(value: unknown): value is CareerComparisonLmi {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.region === 'string' &&
    isNullableFiniteNumber(value.demandScore) &&
    isNullableFiniteNumber(value.growthRatePct) &&
    isNullableSafeInteger(value.openJobPostingsCount) &&
    typeof value.snapshotDate === 'string'
  );
}

/** CareerComparisonResponse.SalaryResponse: entry/mid nullable, currency constant "VND". */
function isValidComparisonSalary(value: unknown): value is CareerComparisonSalary {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isNullableFiniteNumber(value.entry) &&
    isNullableFiniteNumber(value.mid) &&
    typeof value.currency === 'string'
  );
}

function isValidCareerComparisonItem(value: unknown): value is CareerComparisonItem {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isFiniteNumber(value.occupationId) &&
    isOptionalNullableString(value.occupationCode) &&
    typeof value.occupationTitle === 'string' &&
    isOptionalNullableString(value.groupName) &&
    isFiniteNumber(value.finalScore) &&
    isValidScoreBreakdown(value.scoreBreakdown) &&
    isFiniteNumber(value.matchPercentage) &&
    Array.isArray(value.matchedSkills) &&
    value.matchedSkills.every(isValidMatchedSkillItem) &&
    Array.isArray(value.missingEssentialSkills) &&
    value.missingEssentialSkills.every(isValidMissingSkillItem) &&
    Array.isArray(value.missingOptionalSkills) &&
    value.missingOptionalSkills.every(isValidMissingSkillItem) &&
    (value.lmi === null || isValidComparisonLmi(value.lmi)) &&
    isValidComparisonSalary(value.salary)
  );
}

/**
 * Validates and parses a positive integer occupationId from route params.
 */
export function parseOccupationId(rawId: string | undefined): number | null {
  if (!rawId) {
    return null;
  }
  const trimmed = rawId.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

/**
 * Type guard for cancelled / aborted requests (Axios CanceledError or DOM AbortError).
 */
export function isRequestAbortedError(error: unknown): boolean {
  if (axios.isCancel(error)) {
    return true;
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return true;
  }
  if (axios.isAxiosError(error) && error.code === 'ERR_CANCELED') {
    return true;
  }
  return false;
}

/**
 * Distinguishes HTTP 400 NO_SKILLS_DECLARED from other HTTP 400 errors
 * (such as INVALID_LIMIT or INVALID_PARAMETER).
 */
export function isNoSkillsDeclaredError(error: unknown): boolean {
  if (!axios.isAxiosError<ApiErrorResponse>(error)) {
    return false;
  }
  if (error.response?.status !== 400) {
    return false;
  }
  const errorCode = error.response.data?.error;
  return (
    typeof errorCode === 'string' &&
    errorCode.trim().toUpperCase() === NO_SKILLS_DECLARED_ERROR_CODE
  );
}

/**
 * Checks whether an error corresponds to HTTP 404 Not Found.
 */
export function isOccupationNotFoundError(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404;
}

function getApiErrorCode(error: unknown): string | null {
  if (!axios.isAxiosError<ApiErrorResponse>(error)) {
    return null;
  }
  const code = error.response?.data?.error;
  return typeof code === 'string' && code.trim().length > 0
    ? code.trim().toUpperCase()
    : null;
}

/**
 * HTTP 400 INVALID_PARAMETER of GET /recommendations/compare: missing,
 * malformed, duplicate or nonpositive IDs, or a count outside 2-4.
 */
export function isInvalidParameterError(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 400) {
    return false;
  }
  return getApiErrorCode(error) === INVALID_PARAMETER_ERROR_CODE;
}

/**
 * HTTP 404 RESOURCE_NOT_FOUND of GET /recommendations/compare: at least one
 * requested occupation ID does not exist (or was removed from the catalog).
 */
export function isCompareResourceNotFoundError(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 404) {
    return false;
  }
  const code = getApiErrorCode(error);
  return code === null || code === RESOURCE_NOT_FOUND_ERROR_CODE;
}

/**
 * Extracts a user-friendly error message from Axios / unknown errors.
 */
export function extractRecommendationErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const apiMessage = error.response?.data?.message;
    if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
      return apiMessage;
    }
    if (!error.response) {
      return 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra đường truyền và thử lại.';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

/**
 * GET /api/v1/recommendations?limit=10
 * Uses shared apiClient (baseURL already includes /api/v1 and attaches JWT).
 * Throws an error if response payload does not match the expected array schema;
 * returns [] for a valid empty array so the UI renders the empty state.
 */
export async function getPersonalizedRecommendations(
  limit: number = DEFAULT_RECOMMENDATIONS_LIMIT,
  signal?: AbortSignal,
  mode: 'record' | 'preview' = 'record'
): Promise<CareerRecommendationItem[]> {
  const endpoint = mode === 'preview' ? '/recommendations/preview' : '/recommendations';
  const response = await apiClient.get<unknown>(endpoint, {
    params: { limit },
    signal,
  });

  if (!Array.isArray(response.data)) {
    throw new Error('Dữ liệu gợi ý nghề nghiệp trả về không đúng định dạng.');
  }

  if (!response.data.every(isValidRecommendationItem)) {
    throw new Error('Dữ liệu gợi ý nghề nghiệp trả về thiếu trường bắt buộc hoặc sai kiểu.');
  }

  return response.data.slice(0, limit);
}

/**
 * GET /api/v1/recommendations/{occupationId}/skill-gap
 * Throws an error if response payload does not match SkillGapResponse schema.
 */
export async function getSkillGapDiagnostic(
  occupationId: number,
  signal?: AbortSignal
): Promise<SkillGapDiagnostic> {
  const response = await apiClient.get<unknown>(
    `/recommendations/${occupationId}/skill-gap`,
    { signal }
  );

  if (!isValidSkillGapDiagnostic(response.data)) {
    throw new Error('Dữ liệu khoảng cách kỹ năng trả về không đúng định dạng.');
  }

  return response.data;
}

/**
 * GET /api/v1/recommendations/compare?occupationIds=1,2,3 (FR-18, W5-T1).
 * Uses shared apiClient (GAP-01: no repeated /api/v1 prefix; JWT attached
 * by the request interceptor). The backend answers with a direct JSON array
 * in exactly the requested ID order and never writes recommendation_logs.
 * Throws when the payload does not match the CareerComparisonResponse
 * schema or when the returned order differs from the requested order.
 * Never falls back to mock data.
 */
export async function compareOccupations(
  occupationIds: number[],
  signal?: AbortSignal
): Promise<CareerComparisonItem[]> {
  const response = await apiClient.get<unknown>('/recommendations/compare', {
    params: { occupationIds: occupationIds.join(',') },
    signal,
  });

  if (!Array.isArray(response.data) || !response.data.every(isValidCareerComparisonItem)) {
    throw new Error('Dữ liệu so sánh nghề nghiệp trả về không đúng định dạng.');
  }

  const items = response.data as CareerComparisonItem[];
  const orderMatches =
    items.length === occupationIds.length &&
    items.every((item, index) => item.occupationId === occupationIds[index]);
  if (!orderMatches) {
    throw new Error('Dữ liệu so sánh nghề nghiệp trả về không đúng thứ tự nghề nghiệp đã yêu cầu.');
  }

  return items;
}

export const recommendationService = {
  getPersonalizedRecommendations,
  getSkillGapDiagnostic,
  compareOccupations,
};
