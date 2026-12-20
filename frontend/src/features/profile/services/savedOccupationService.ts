import axios from 'axios';
import { apiClient } from '../../../api/client';
import type { ApiErrorResponse } from '../../../types/api';
import type { SavedOccupation } from '../types/savedOccupation.types';

const endpoint = '/profile/saved-occupations';

export function isSavedOccupation(value: unknown): value is SavedOccupation {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return Number.isSafeInteger(item.occupationId) && Number(item.occupationId) > 0 &&
    typeof item.occupationCode === 'string' && typeof item.occupationTitle === 'string' &&
    (item.industry === null || typeof item.industry === 'string') &&
    (item.groupName == null || typeof item.groupName === 'string') &&
    (item.demandScore == null || (typeof item.demandScore === 'number' && Number.isFinite(item.demandScore))) &&
    (item.demandRegion == null || typeof item.demandRegion === 'string') &&
    typeof item.savedAt === 'string' && Number.isFinite(Date.parse(item.savedAt));
}

export async function getSavedOccupations(signal?: AbortSignal): Promise<SavedOccupation[]> {
  const { data } = await apiClient.get<unknown>(endpoint, { signal });
  if (!Array.isArray(data) || !data.every(isSavedOccupation)) {
    throw new Error('Dữ liệu nghề đã lưu không đúng định dạng.');
  }
  return data;
}

export async function saveOccupation(occupationId: number): Promise<SavedOccupation> {
  // W5-T2 rejects even {} or null bodies. Send no body at all.
  const { data } = await apiClient.post<unknown>(`${endpoint}/${occupationId}`);
  if (!isSavedOccupation(data) || data.occupationId !== occupationId) {
    throw new Error('Dữ liệu nghề vừa lưu không đúng định dạng. Vui lòng tải lại danh sách.');
  }
  return data;
}

export async function removeSavedOccupation(occupationId: number): Promise<void> {
  try {
    await apiClient.delete(`${endpoint}/${occupationId}`);
  } catch (error: unknown) {
    // Another tab may already have removed this user's bookmark.
    if (axios.isAxiosError<ApiErrorResponse>(error) && error.response?.status === 404 &&
      error.response.data?.error === 'SAVED_OCCUPATION_NOT_FOUND') return;
    throw error;
  }
}
