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
import { localizeNoSkillsMessage } from '../utils/localizeRecommendationText';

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

interface ComparisonState {
  idsKey: string;
  comparison: CareerComparisonItem[] | null;
  isLoading: boolean;
  isNoSkillsError: boolean;
  noSkillsMessage: string | null;
  isInvalidParameter: boolean;
  invalidParameterMessage: string | null;
  isNotFound: boolean;
  notFoundMessage: string | null;
  error: string | null;
}

function createIdleState(idsKey: string, isLoading: boolean): ComparisonState {
  return {
    idsKey,
    comparison: null,
    isLoading,
    isNoSkillsError: false,
    noSkillsMessage: null,
    isInvalidParameter: false,
    invalidParameterMessage: null,
    isNotFound: false,
    notFoundMessage: null,
    error: null,
  };
}

/**
 * Manages the GET /recommendations/compare state for the current selection.
 *
 * State is bound to `idsKey` so changing the selection never exposes stale
 * comparison data or stale errors during the render before `useEffect` runs.
 * Fetches automatically while 2-4 unique occupation IDs are selected and
 * aborts the in-flight request whenever the selection changes. Selections
 * outside 2-4 IDs never call the API. No mock fallback is ever used.
 */
export function useOccupationComparison(occupationIds: number[]): UseOccupationComparisonResult {
  const idsKey = occupationIds.join(',');
  const isSelectionComplete =
    occupationIds.length >= COMPARE_MIN_OCCUPATIONS &&
    occupationIds.length <= COMPARE_MAX_OCCUPATIONS;

  const [state, setState] = useState<ComparisonState>(() =>
    createIdleState(idsKey, isSelectionComplete)
  );
  const [reloadToken, setReloadToken] = useState<number>(0);
  const requestIdRef = useRef<number>(0);

  useEffect(() => {
    const currentRequestId = ++requestIdRef.current;

    const ids = idsKey.length > 0 ? idsKey.split(',').map(Number) : [];
    const complete =
      ids.length >= COMPARE_MIN_OCCUPATIONS && ids.length <= COMPARE_MAX_OCCUPATIONS;

    setState(createIdleState(idsKey, complete));

    if (!complete) {
      return;
    }

    const controller = new AbortController();

    const loadComparison = async () => {
      try {
        const data = await recommendationService.compareOccupations(ids, controller.signal);
        if (controller.signal.aborted || requestIdRef.current !== currentRequestId) {
          return;
        }
        setState({
          ...createIdleState(idsKey, false),
          comparison: data,
        });
      } catch (err: unknown) {
        if (
          controller.signal.aborted ||
          isRequestAbortedError(err) ||
          requestIdRef.current !== currentRequestId
        ) {
          return;
        }

        if (isNoSkillsDeclaredError(err)) {
          setState({
            ...createIdleState(idsKey, false),
            isNoSkillsError: true,
            noSkillsMessage: localizeNoSkillsMessage(
              extractRecommendationErrorMessage(
                err,
                'Bạn chưa khai báo kỹ năng nào trong hồ sơ cá nhân.'
              )
            ),
          });
        } else if (isCompareResourceNotFoundError(err)) {
          setState({
            ...createIdleState(idsKey, false),
            isNotFound: true,
            notFoundMessage: extractRecommendationErrorMessage(
              err,
              'Một hoặc các nghề đã chọn không tồn tại hoặc đã bị gỡ khỏi danh mục.'
            ),
          });
        } else if (isInvalidParameterError(err)) {
          setState({
            ...createIdleState(idsKey, false),
            isInvalidParameter: true,
            invalidParameterMessage: extractRecommendationErrorMessage(
              err,
              'Danh sách nghề so sánh không hợp lệ. Hãy chọn 2 đến 4 nghề không trùng nhau.'
            ),
          });
        } else {
          setState({
            ...createIdleState(idsKey, false),
            error: extractRecommendationErrorMessage(
              err,
              'Không thể tải kết quả so sánh nghề nghiệp lúc này. Vui lòng thử lại.'
            ),
          });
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

  const effectiveState =
    state.idsKey === idsKey ? state : createIdleState(idsKey, isSelectionComplete);

  return {
    comparison: effectiveState.comparison,
    isLoading: effectiveState.isLoading,
    isNoSkillsError: effectiveState.isNoSkillsError,
    noSkillsMessage: effectiveState.noSkillsMessage,
    isInvalidParameter: effectiveState.isInvalidParameter,
    invalidParameterMessage: effectiveState.invalidParameterMessage,
    isNotFound: effectiveState.isNotFound,
    notFoundMessage: effectiveState.notFoundMessage,
    error: effectiveState.error,
    reload,
  };
}
