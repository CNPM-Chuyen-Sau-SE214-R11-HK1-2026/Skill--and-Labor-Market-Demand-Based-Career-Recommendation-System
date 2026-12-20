import axios from 'axios';
import { apiClient } from '../../../api/client';
import type { PageResponse } from '../../../types/api';
import type {
  JobDetail,
  JobFilterOptions,
  JobRecommendationListResponse,
  JobSearchFilters,
  JobSummary,
  SavedJobItem,
} from '../types/job.types';

export function isJobRequestAborted(error: unknown): boolean {
  return axios.isCancel(error) || (error as { name?: string } | null)?.name === 'AbortError';
}

export function extractJobErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; error?: string } | undefined;
    if (data?.message && data.message.trim().length > 0) {
      return data.message;
    }
    if (!error.response) {
      return 'Không thể kết nối đến máy chủ. Vui lòng thử lại.';
    }
  }
  return fallback;
}

export async function searchJobs(
  filters: JobSearchFilters,
  signal?: AbortSignal
): Promise<PageResponse<JobSummary>> {
  const params: Record<string, string | number> = {
    page: filters.page ?? 0,
    size: filters.size ?? 12,
  };
  if (filters.keyword?.trim()) params.keyword = filters.keyword.trim();
  if (filters.occupationId) params.occupationId = filters.occupationId;
  if (filters.companyId) params.companyId = filters.companyId;
  if (filters.industry?.trim()) params.industry = filters.industry.trim();
  if (filters.location?.trim()) params.location = filters.location.trim();
  if (filters.workMode) params.workMode = filters.workMode;
  if (filters.experienceLevel) params.experienceLevel = filters.experienceLevel;
  if (filters.salaryMin != null) params.salaryMin = filters.salaryMin;
  if (filters.salaryMax != null) params.salaryMax = filters.salaryMax;

  const { data } = await apiClient.get<PageResponse<JobSummary>>('/jobs', { params, signal });
  return data;
}

export async function getJobFilterOptions(signal?: AbortSignal): Promise<JobFilterOptions> {
  const { data } = await apiClient.get<JobFilterOptions>('/jobs/filters', { signal });
  return data;
}

export async function getJobDetail(id: number, signal?: AbortSignal): Promise<JobDetail> {
  const { data } = await apiClient.get<JobDetail>(`/jobs/${id}`, { signal });
  return data;
}

export async function getRecommendedJobs(
  limit = 10,
  targetOccupationId?: number,
  signal?: AbortSignal
): Promise<JobRecommendationListResponse> {
  const params: Record<string, number> = { limit };
  if (targetOccupationId && targetOccupationId > 0) {
    params.targetOccupationId = targetOccupationId;
  }
  const { data } = await apiClient.get<JobRecommendationListResponse>('/jobs/recommended', {
    params,
    signal,
  });
  return data;
}

export async function getSavedJobs(signal?: AbortSignal): Promise<SavedJobItem[]> {
  const { data } = await apiClient.get<SavedJobItem[]>('/profile/saved-jobs', { signal });
  return data;
}

export async function saveJob(jobId: number): Promise<SavedJobItem> {
  const { data } = await apiClient.post<SavedJobItem>(`/profile/saved-jobs/${jobId}`);
  return data;
}

export async function removeSavedJob(jobId: number): Promise<void> {
  await apiClient.delete(`/profile/saved-jobs/${jobId}`);
}
