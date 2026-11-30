import axios from 'axios';
import { apiClient } from '../../../api/client';
import type { ApiErrorResponse } from '../../../types/api';
import type {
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
  signal?: AbortSignal
): Promise<CareerRecommendationItem[]> {
  const response = await apiClient.get<unknown>('/recommendations', {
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

export const recommendationService = {
  getPersonalizedRecommendations,
  getSkillGapDiagnostic,
};
