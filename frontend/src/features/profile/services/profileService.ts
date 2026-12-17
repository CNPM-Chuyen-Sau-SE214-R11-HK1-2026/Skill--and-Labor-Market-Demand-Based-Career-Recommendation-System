import axios from 'axios';
import { apiClient } from '../../../api/client';
import type { ApiErrorResponse } from '../../../types/api';
import type {
  AddCandidateSkillRequest,
  AddCandidateSkillResponse,
  CandidateProfile,
  CandidateSkill,
  SkillCatalogItem,
  UpdateCandidateProfileRequest,
  UpdateCandidateSkillRequest,
} from '../types/profile.types';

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
 * Checks whether an error corresponds to HTTP 404 PROFILE_NOT_FOUND
 * (normal state for a new candidate who has not created a profile yet).
 */
export function isProfileNotFoundError(error: unknown): boolean {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const status = error.response?.status;
    const errorCode = error.response?.data?.error;
    return status === 404 && (!errorCode || errorCode === 'PROFILE_NOT_FOUND');
  }
  return false;
}

/**
 * Extracts a user-friendly error message from Axios API errors.
 */
export function extractProfileErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const apiMessage = error.response?.data?.message;
    const trimmedApiMessage = typeof apiMessage === 'string' ? apiMessage.trim() : '';
    const firstFieldError = error.response?.data?.errors?.find(
      (item) => typeof item?.reason === 'string' && item.reason.trim().length > 0
    );
    if (trimmedApiMessage.length > 0) {
      if (firstFieldError) {
        return `${trimmedApiMessage} (${firstFieldError.reason.trim()})`;
      }
      return trimmedApiMessage;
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

export async function getCandidateProfile(
  signal?: AbortSignal
): Promise<CandidateProfile> {
  const response = await apiClient.get<CandidateProfile>('/profile', { signal });
  return response.data;
}

export async function updateCandidateProfile(
  payload: UpdateCandidateProfileRequest
): Promise<CandidateProfile> {
  const response = await apiClient.put<CandidateProfile>('/profile', payload);
  return response.data;
}

export async function getCandidateSkills(
  signal?: AbortSignal
): Promise<CandidateSkill[]> {
  const response = await apiClient.get<CandidateSkill[]>('/profile/skills', { signal });
  return response.data;
}

export async function addCandidateSkill(
  payload: AddCandidateSkillRequest
): Promise<AddCandidateSkillResponse> {
  const response = await apiClient.post<AddCandidateSkillResponse>('/profile/skills', payload);
  return response.data;
}

export async function updateCandidateSkill(
  skillId: number,
  payload: UpdateCandidateSkillRequest
): Promise<CandidateSkill> {
  const response = await apiClient.put<CandidateSkill>(
    `/profile/skills/${skillId}`,
    payload
  );
  return response.data;
}

export async function deleteCandidateSkill(skillId: number): Promise<void> {
  await apiClient.delete(`/profile/skills/${skillId}`);
}

export async function searchSkills(
  query: string,
  signal?: AbortSignal
): Promise<SkillCatalogItem[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const response = await apiClient.get<SkillCatalogItem[]>('/skills', {
    params: { query: trimmed },
    signal,
  });
  return response.data;
}

export const profileService = {
  getCandidateProfile,
  updateCandidateProfile,
  getCandidateSkills,
  addCandidateSkill,
  updateCandidateSkill,
  deleteCandidateSkill,
  searchSkills,
};
