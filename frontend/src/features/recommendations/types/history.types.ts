export interface RecommendationHistoryItem {
  id: number;
  occupationId: number;
  occupationCode: string;
  occupationTitle: string;
  groupName: string | null;
  matchScore: number;
  skillGapCount: number;
  recommendationDate: string;
  createdAt: string;
  inputSnapshot: Record<string, unknown> | null;
}
