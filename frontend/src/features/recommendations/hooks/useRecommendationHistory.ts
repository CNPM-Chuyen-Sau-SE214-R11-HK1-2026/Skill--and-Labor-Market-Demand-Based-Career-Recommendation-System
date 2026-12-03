import { useCallback, useEffect, useState } from 'react';
import type { PageResponse } from '../../../types/api';
import type { RecommendationHistoryItem } from '../types/history.types';
import { getRecommendationHistory } from '../services/historyService';
import { extractRecommendationErrorMessage, isRequestAbortedError } from '../services/recommendationService';

export function useRecommendationHistory(page: number) {
  const [data, setData] = useState<PageResponse<RecommendationHistoryItem> | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setData(null);
    void getRecommendationHistory(page, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted && !isRequestAbortedError(cause)) {
        setError(extractRecommendationErrorMessage(cause, 'Không thể tải lịch sử gợi ý.'));
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [page, revision]);
  return { data, isLoading, error, reload };
}
