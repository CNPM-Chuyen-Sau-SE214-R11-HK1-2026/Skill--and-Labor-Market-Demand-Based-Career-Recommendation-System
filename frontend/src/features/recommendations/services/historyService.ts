import { apiClient } from '../../../api/client';
import type { PageResponse } from '../../../types/api';
import type { RecommendationHistoryItem } from '../types/history.types';

export const HISTORY_PAGE_SIZE = 10;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isDate = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));

export function isHistoryPage(value: unknown): value is PageResponse<RecommendationHistoryItem> {
  return isRecord(value) && Array.isArray(value.content) &&
    value.content.every((item: unknown) => isRecord(item) &&
      isCount(item.id) && item.id > 0 && isCount(item.occupationId) && item.occupationId > 0 &&
      typeof item.occupationCode === 'string' && typeof item.occupationTitle === 'string' &&
      (item.groupName === null || typeof item.groupName === 'string') &&
      typeof item.matchScore === 'number' && Number.isFinite(item.matchScore) &&
      item.matchScore >= 0 && item.matchScore <= 100 && isCount(item.skillGapCount) &&
      isDate(item.recommendationDate) && isDate(item.createdAt) &&
      (item.inputSnapshot === null || isRecord(item.inputSnapshot))) &&
    isCount(value.pageNumber) && isCount(value.pageSize) && value.pageSize > 0 &&
    isCount(value.totalElements) && isCount(value.totalPages) && typeof value.last === 'boolean';
}

export async function getRecommendationHistory(page: number, signal?: AbortSignal) {
  const { data } = await apiClient.get<unknown>('/recommendations/history', {
    params: { page, size: HISTORY_PAGE_SIZE }, signal,
  });
  if (!isHistoryPage(data)) throw new Error('Dữ liệu lịch sử gợi ý không đúng định dạng.');
  return data;
}
