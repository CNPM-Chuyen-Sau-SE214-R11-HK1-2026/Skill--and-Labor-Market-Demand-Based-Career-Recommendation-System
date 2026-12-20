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

export const MAX_JOB_SEARCH_PAGE = 10000;

export interface JobSearchParamsInspection {
  filters: JobSearchFilters;
  warnings: string[];
  salaryError: string | null;
}

const VALID_WORK_MODES = new Set<WorkMode>(['REMOTE', 'HYBRID', 'ONSITE']);
const VALID_EXPERIENCE_LEVELS = new Set<ExperienceLevel>([
  'INTERN',
  'FRESHER',
  'JUNIOR',
  'MID',
  'SENIOR',
  'LEAD',
]);

function parsePositiveSafeInt(raw: string | null): number | undefined {
  if (!raw || !/^\d+$/.test(raw.trim())) return undefined;
  const value = Number(raw.trim());
  return Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function parseNonNegativeFinite(raw: string | null): number | undefined {
  if (!raw || raw.trim() === '') return undefined;
  const value = Number(raw.trim());
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

function parseSafePage(raw: string | null): { page: number; valid: boolean } {
  if (raw === null || raw.trim() === '') {
    return { page: 0, valid: true };
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return { page: 0, valid: false };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_JOB_SEARCH_PAGE) {
    return { page: 0, valid: false };
  }
  return { page: value, valid: true };
}

export function inspectJobSearchParams(params: URLSearchParams): JobSearchParamsInspection {
  const warnings: string[] = [];

  const occupationRaw = params.get('occupationId');
  const occupationId = parsePositiveSafeInt(occupationRaw);
  if (occupationRaw !== null && occupationRaw.trim() !== '' && occupationId === undefined) {
    warnings.push('Tham số nghề nghiệp (occupationId) không hợp lệ và đã được bỏ qua.');
  }

  const companyRaw = params.get('companyId');
  const companyId = parsePositiveSafeInt(companyRaw);
  if (companyRaw !== null && companyRaw.trim() !== '' && companyId === undefined) {
    warnings.push('Tham số doanh nghiệp (companyId) không hợp lệ và đã được bỏ qua.');
  }

  const workModeRaw = params.get('workMode');
  const workModeCandidate = workModeRaw?.trim().toUpperCase();
  const workMode =
    workModeCandidate && VALID_WORK_MODES.has(workModeCandidate as WorkMode)
      ? (workModeCandidate as WorkMode)
      : undefined;
  if (workModeRaw !== null && workModeRaw.trim() !== '' && workMode === undefined) {
    warnings.push('Hình thức làm việc (workMode) không hợp lệ và đã được bỏ qua.');
  }

  const expRaw = params.get('experienceLevel');
  const expCandidate = expRaw?.trim().toUpperCase();
  const experienceLevel =
    expCandidate && VALID_EXPERIENCE_LEVELS.has(expCandidate as ExperienceLevel)
      ? (expCandidate as ExperienceLevel)
      : undefined;
  if (expRaw !== null && expRaw.trim() !== '' && experienceLevel === undefined) {
    warnings.push('Cấp bậc kinh nghiệm (experienceLevel) không hợp lệ và đã được bỏ qua.');
  }

  const pageCheck = parseSafePage(params.get('page'));
  if (!pageCheck.valid) {
    warnings.push('Tham số trang (page) không hợp lệ và đã được đưa về trang đầu.');
  }

  const salaryMinRaw = params.get('salaryMin') ?? '';
  const salaryMaxRaw = params.get('salaryMax') ?? '';
  const salaryCheck = validateSalaryFilter(salaryMinRaw, salaryMaxRaw);
  const salaryMin = salaryCheck.error ? undefined : parseNonNegativeFinite(params.get('salaryMin'));
  const salaryMax = salaryCheck.error ? undefined : parseNonNegativeFinite(params.get('salaryMax'));

  return {
    filters: {
      keyword: params.get('keyword') || undefined,
      occupationId,
      companyId,
      industry: params.get('industry') || undefined,
      location: params.get('location') || undefined,
      workMode,
      experienceLevel,
      salaryMin,
      salaryMax,
      page: pageCheck.page,
      size: 12,
    },
    warnings,
    salaryError: salaryCheck.error,
  };
}

export function parseJobFiltersFromParams(params: URLSearchParams): JobSearchFilters {
  return inspectJobSearchParams(params).filters;
}

export function toSafeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw || raw.trim() === '') return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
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
