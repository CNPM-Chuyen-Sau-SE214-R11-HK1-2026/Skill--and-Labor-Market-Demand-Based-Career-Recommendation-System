import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_RECOMMENDATIONS_LIMIT,
  extractRecommendationErrorMessage,
  isNoSkillsDeclaredError,
  isRequestAbortedError,
  recommendationService,
} from '../services/recommendationService';
import type { CareerRecommendationItem } from '../types/recommendation.types';
import { localizeNoSkillsMessage } from '../utils/localizeRecommendationText';

export interface UseRecommendationsResult {
  recommendations: CareerRecommendationItem[];
  isLoading: boolean;
  isNoSkillsError: boolean;
  noSkillsMessage: string | null;
  error: string | null;
  reload: () => void;
}

export function useRecommendations(
  limit: number = DEFAULT_RECOMMENDATIONS_LIMIT,
  mode: 'record' | 'preview' = 'record'
): UseRecommendationsResult {
  const [recommendations, setRecommendations] = useState<CareerRecommendationItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isNoSkillsError, setIsNoSkillsError] = useState<boolean>(false);
  const [noSkillsMessage, setNoSkillsMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState<number>(0);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    const loadRecommendations = async () => {
      setIsLoading(true);
      setError(null);
      setIsNoSkillsError(false);
      setNoSkillsMessage(null);

      try {
        const data = await recommendationService.getPersonalizedRecommendations(
          limit,
          controller.signal,
          mode
        );
        if (!isActive) return;
        setRecommendations(data);
      } catch (err: unknown) {
        if (!isActive || isRequestAbortedError(err)) return;

        setRecommendations([]);
        if (isNoSkillsDeclaredError(err)) {
          setIsNoSkillsError(true);
          setNoSkillsMessage(
            localizeNoSkillsMessage(
              extractRecommendationErrorMessage(
                err,
                'Bạn chưa khai báo kỹ năng nào trong hồ sơ cá nhân.'
              )
            )
          );
        } else {
          setError(
            extractRecommendationErrorMessage(
              err,
              'Không thể tải danh sách gợi ý nghề nghiệp lúc này. Vui lòng thử lại.'
            )
          );
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    };

    void loadRecommendations();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [limit, mode, reloadToken]);

  const reload = useCallback(() => {
    setReloadToken((prev) => prev + 1);
  }, []);

  return {
    recommendations,
    isLoading,
    isNoSkillsError,
    noSkillsMessage,
    error,
    reload,
  };
}
