import { useCallback, useEffect, useRef, useState } from 'react';
import {
  extractRecommendationErrorMessage,
  isOccupationNotFoundError,
  isRequestAbortedError,
  parseOccupationId,
  recommendationService,
} from '../services/recommendationService';
import type { SkillGapDiagnostic } from '../types/recommendation.types';

export interface UseSkillGapResult {
  occupationId: number | null;
  skillGap: SkillGapDiagnostic | null;
  isLoading: boolean;
  isInvalidId: boolean;
  isNotFound: boolean;
  error: string | null;
  reload: () => void;
}

export function useSkillGap(rawOccupationId: string | undefined): UseSkillGapResult {
  const occupationId = parseOccupationId(rawOccupationId);
  const isInvalidId = occupationId === null;

  const [skillGap, setSkillGap] = useState<SkillGapDiagnostic | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(!isInvalidId);
  const [isNotFound, setIsNotFound] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState<number>(0);

  const requestIdRef = useRef<number>(0);

  useEffect(() => {
    const currentRequestId = ++requestIdRef.current;

    if (occupationId === null) {
      setSkillGap(null);
      setIsLoading(false);
      setIsNotFound(false);
      setError(null);
      return;
    }

    const controller = new AbortController();

    const loadSkillGap = async () => {
      setIsLoading(true);
      setSkillGap(null);
      setIsNotFound(false);
      setError(null);

      try {
        const data = await recommendationService.getSkillGapDiagnostic(
          occupationId,
          controller.signal
        );
        if (controller.signal.aborted || requestIdRef.current !== currentRequestId) {
          return;
        }
        setSkillGap(data);
      } catch (err: unknown) {
        if (controller.signal.aborted || isRequestAbortedError(err) || requestIdRef.current !== currentRequestId) {
          return;
        }

        if (isOccupationNotFoundError(err)) {
          setIsNotFound(true);
          setError(null);
        } else {
          setError(
            extractRecommendationErrorMessage(
              err,
              'Không thể tải phân tích khoảng cách kỹ năng lúc này. Vui lòng thử lại.'
            )
          );
        }
      } finally {
        if (!controller.signal.aborted && requestIdRef.current === currentRequestId) {
          setIsLoading(false);
        }
      }
    };

    void loadSkillGap();

    return () => {
      controller.abort();
    };
  }, [occupationId, reloadToken]);

  const reload = useCallback(() => {
    if (occupationId !== null) {
      setReloadToken((prev) => prev + 1);
    }
  }, [occupationId]);

  return {
    occupationId,
    skillGap,
    isLoading,
    isInvalidId,
    isNotFound,
    error,
    reload,
  };
}
