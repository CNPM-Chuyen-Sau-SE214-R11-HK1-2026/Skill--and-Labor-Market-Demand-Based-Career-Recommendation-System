import type {
  ExperienceLevel,
  JobSearchFilters,
  WorkMode,
} from '../types/job.types';

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  REMOTE: 'Làm việc từ xa',
  HYBRID: 'Kết hợp (Hybrid)',
  ONSITE: 'Tại văn phòng',
};

export const EXPERIENCE_LEVEL_LABELS: Record<ExperienceLevel, string> = {
  INTERN: 'Thực tập sinh',
  FRESHER: 'Mới tốt nghiệp',
  JUNIOR: 'Junior',
  MID: 'Middle',
  SENIOR: 'Senior',
  LEAD: 'Trưởng nhóm / Lead',
};

export const UNAVAILABLE_SAVED_JOB_LABEL = 'Tin tuyển dụng không còn khả dụng';

export function formatJobSalary(min: number | null | undefined, max: number | null | undefined): string {
  const formatVnd = (value: number) => `${Math.round(value).toLocaleString('vi-VN')} VNĐ`;
  if (min == null && max == null) {
    return 'Thỏa thuận';
  }
  if (min != null && max == null) {
    return `Từ ${formatVnd(min)}`;
  }
  if (min == null && max != null) {
    return `Đến ${formatVnd(max)}`;
  }
  return `${formatVnd(min as number)} – ${formatVnd(max as number)}`;
}

export function formatDeadline(date: string | null | undefined): string {
  if (!date) {
    return 'Tuyển thường trực';
  }
  const parts = date.split('-');
  if (parts.length !== 3) {
    return date;
  }
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function parseJobFiltersFromParams(params: URLSearchParams): JobSearchFilters {
  const parsePositiveInt = (raw: string | null): number | undefined => {
    if (!raw || !/^\d+$/.test(raw)) return undefined;
    const value = Number(raw);
    return Number.isSafeInteger(value) && value > 0 ? value : undefined;
  };
  const parseNonNegativeNumber = (raw: string | null): number | undefined => {
    if (!raw || raw.trim() === '') return undefined;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : undefined;
  };
  const workModeRaw = params.get('workMode')?.toUpperCase();
  const workMode =
    workModeRaw === 'REMOTE' || workModeRaw === 'HYBRID' || workModeRaw === 'ONSITE'
      ? workModeRaw
      : undefined;

  const expRaw = params.get('experienceLevel')?.toUpperCase();
  const experienceLevel =
    expRaw === 'INTERN' ||
    expRaw === 'FRESHER' ||
    expRaw === 'JUNIOR' ||
    expRaw === 'MID' ||
    expRaw === 'SENIOR' ||
    expRaw === 'LEAD'
      ? expRaw
      : undefined;

  const pageRaw = params.get('page');
  const page = pageRaw && /^\d+$/.test(pageRaw) ? Number(pageRaw) : 0;

  return {
    keyword: params.get('keyword') || undefined,
    occupationId: parsePositiveInt(params.get('occupationId')),
    companyId: parsePositiveInt(params.get('companyId')),
    industry: params.get('industry') || undefined,
    location: params.get('location') || undefined,
    workMode,
    experienceLevel,
    salaryMin: parseNonNegativeNumber(params.get('salaryMin')),
    salaryMax: parseNonNegativeNumber(params.get('salaryMax')),
    page,
    size: 12,
  };
}

export function buildJobSearchParams(filters: JobSearchFilters): Record<string, string> {
  const result: Record<string, string> = {};
  if (filters.keyword?.trim()) result.keyword = filters.keyword.trim();
  if (filters.occupationId) result.occupationId = String(filters.occupationId);
  if (filters.companyId) result.companyId = String(filters.companyId);
  if (filters.industry?.trim()) result.industry = filters.industry.trim();
  if (filters.location?.trim()) result.location = filters.location.trim();
  if (filters.workMode) result.workMode = filters.workMode;
  if (filters.experienceLevel) result.experienceLevel = filters.experienceLevel;
  if (filters.salaryMin != null && Number.isFinite(filters.salaryMin)) {
    result.salaryMin = String(filters.salaryMin);
  }
  if (filters.salaryMax != null && Number.isFinite(filters.salaryMax)) {
    result.salaryMax = String(filters.salaryMax);
  }
  if (filters.page && filters.page > 0) result.page = String(filters.page);
  return result;
}

export function relatedJobsUrl(occupationId: number): string {
  return `/jobs?occupationId=${occupationId}`;
}

export function validateSalaryFilter(
  minRaw: string,
  maxRaw: string
): { error: string | null; min?: number; max?: number } {
  const min = minRaw.trim() === '' ? undefined : Number(minRaw);
  const max = maxRaw.trim() === '' ? undefined : Number(maxRaw);
  if ((min !== undefined && (!Number.isFinite(min) || min < 0))
      || (max !== undefined && (!Number.isFinite(max) || max < 0))) {
    return { error: 'Mức lương phải là số không âm.' };
  }
  if (min !== undefined && max !== undefined && min > max) {
    return { error: 'Mức lương tối thiểu không được lớn hơn mức lương tối đa.' };
  }
  return { error: null, min, max };
}
