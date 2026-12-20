import type { MarketEvidence } from '../../../types/marketEvidence';
export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface OccupationGroupOption {
  id: number;
  name: string;
}

export interface OccupationSummary {
  id: number;
  code: string;
  title: string;
  groupName: string | null;
  averageSalaryMin: number | null;
  averageSalaryMax: number | null;
  demandScore: number | null;
  growthRatePct: number | null;
}

export interface OccupationMarketIndicators {
  demandScore: number | null;
  growthRatePct: number | null;
  shortageLevel: string | null;
  openingsCount: number | null;
  dataPeriod: string | null;
  sourceName: string | null;
}

export interface OccupationMarketPoint {
  snapshotDate: string;
  marketEvidence?: MarketEvidence | null;
  updatedAt?: string | null;
  region: string;
  demandScore: number | null;
  growthRatePct: number | null;
  openJobPostingsCount: number | null;
  competitiveIndex: number | null;
}

export interface OccupationSkill {
  skillId: number;
  skillCode: string;
  skillName: string;
  importanceType: 'ESSENTIAL' | 'OPTIONAL' | string;
  weight: number | null;
}

export interface OccupationDetail extends Omit<
  OccupationSummary,
  'averageSalaryMin' | 'averageSalaryMax' | 'demandScore' | 'growthRatePct'
> {
  description: string;
  salaryRange: {
    min: number | null;
    max: number | null;
    currency: string;
  };
  marketIndicators: OccupationMarketIndicators | null;
  skills: OccupationSkill[];
}

export interface OccupationSearchParams {
  query?: string;
  groupId?: number;
  page?: number;
  size?: number;
  sort?: string;
}
