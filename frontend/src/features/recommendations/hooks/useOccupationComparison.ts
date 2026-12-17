import { useCallback, useEffect, useRef, useState } from 'react';
import {
  COMPARE_MAX_OCCUPATIONS,
  COMPARE_MIN_OCCUPATIONS,
  extractRecommendationErrorMessage,
  isCompareResourceNotFoundError,
  isInvalidParameterError,
  isNoSkillsDeclaredError,
  isRequestAbortedError,
  recommendationService,
} from '../services/recommendationService';
import type { CareerComparisonItem } from '../types/recommendation.types';

export interface UseOccupationComparisonResult {
  comparison: CareerComparisonItem[] | null;
  isLoading: boolean;
  isNoSkillsError: boolean;
  noSkillsMessage: string | null;
  isInvalidParameter: boolean;
  invalidParameterMessage: string | null;
  isNotFound: boolean;
  notFoundMessage: string | null;
  error: string | null;
  reload: () => void;
}

/**
 * Manages the GET /recommendations/compare state for the current selection.
 *
 * Fetches automatically while 2-4 unique occupation IDs are selected and
 * aborts the in-flight request whenever the selection changes (stale results
 * are never applied). Selections outside 2-4 IDs never call the API; the page
 * renders its own guidance instead. No mock fallback is ever used.
 */
export function useOccupationComparison(occupationIds: number[]): UseOccupationComparisonResult {
  const idsKey = occupationIds.join(',');
  const isInitialSelectionComplete =
    occupationIds.length >= COMPARE_MIN_OCCUPATIONS && occupationIds.length <= COMPARE_MAX_OCCUPATIONS;

  const [comparison, setComparison] = useState<CareerComparisonItem[] | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isInitialSelectionComplete);
  const [isNoSkillsError, setIsNoSkillsError] = useState<boolean>(false);
  const [noSkillsMessage, setNoSkillsMessage] = useState<string | null>(null);
  const [isInvalidParameter, setIsInvalidParameter] = useState<boolean>(false);
  const [invalidParameterMessage, setInvalidParameterMessage] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState<boolean>(false);
  const [notFoundMessage, setNotFoundMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState<number>(0);
  const requestIdRef = useRef<number>(0);

  useEffect(() => {
    const currentRequestId = ++requestIdRef.current;

    setComparison(null);
    setIsNoSkillsError(false);
    setNoSkillsMessage(null);
    setIsInvalidParameter(false);
    setInvalidParameterMessage(null);
    setIsNotFound(false);
    setNotFoundMessage(null);
    setError(null);

    const ids = idsKey.length > 0 ? idsKey.split(',').map(Number) : [];
    const isSelectionComplete =
      ids.length >= COMPARE_MIN_OCCUPATIONS && ids.length <= COMPARE_MAX_OCCUPATIONS;
    if (!isSelectionComplete) {
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);

    const loadComparison = async () => {
      try {
        const data = await recommendationService.compareOccupations(ids, controller.signal);
        if (controller.signal.aborted || requestIdRef.current !== currentRequestId) {
          return;
        }
        setComparison(data);
      } catch (err: unknown) {
        if (
          controller.signal.aborted ||
          isRequestAbortedError(err) ||
          requestIdRef.current !== currentRequestId
        ) {
          return;
        }

        if (isNoSkillsDeclaredError(err)) {
          setIsNoSkillsError(true);
          setNoSkillsMessage(
            extractRecommendationErrorMessage(
              err,
              'Bạn chưa khai báo kỹ năng nào trong hồ sơ cá nhân.'
            )
          );
        } else if (isCompareResourceNotFoundError(err)) {
          setIsNotFound(true);
          setNotFoundMessage(
            extractRecommendationErrorMessage(
              err,
              'Một hoặc các nghề đã chọn không tồn tại hoặc đã bị gỡ khỏi danh mục.'
            )
          );
        } else if (isInvalidParameterError(err)) {
          setIsInvalidParameter(true);
          setInvalidParameterMessage(
            extractRecommendationErrorMessage(
              err,
              'Danh sách nghề so sánh không hợp lệ. Hãy chọn 2 đến 4 nghề không trùng nhau.'
            )
          );
        } else {
          setError(
            extractRecommendationErrorMessage(
              err,
              'Không thể tải kết quả so sánh nghề nghiệp lúc này. Vui lòng thử lại.'
            )
          );
        }
      } finally {
        if (!controller.signal.aborted && requestIdRef.current === currentRequestId) {
          setIsLoading(false);
        }
      }
    };

    void loadComparison();

    return () => {
      controller.abort();
    };
  }, [idsKey, reloadToken]);

  const reload = useCallback(() => {
    setReloadToken((prev) => prev + 1);
  }, []);

  return {
    comparison,
    isLoading,
    isNoSkillsError,
    noSkillsMessage,
    isInvalidParameter,
    invalidParameterMessage,
    isNotFound,
    notFoundMessage,
    error,
    reload,
  };
}