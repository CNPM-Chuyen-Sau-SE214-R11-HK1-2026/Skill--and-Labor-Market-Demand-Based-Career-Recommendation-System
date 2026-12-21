import type { MarketEvidence } from '../../types/marketEvidence';
import { apiClient } from '../../api/client';
import type { OccupationSummary, PageResponse } from '../occupations/types/occupation.types';
import type {
    AdminUser, CatalogOption, LmiItem, OccupationInput, OccupationSkillMapping,
    SkillInput, SkillOption, SkillRequirements, Stats,
} from './model';
import { parseLmiResult } from './model';
import { env } from '../../config/env';

const healthUrl = new URL('/api/health', env.API_BASE_URL).toString();

export const adminApi = {
    heartbeat: (signal?: AbortSignal) => apiClient.post('/activity/heartbeat', undefined, { signal }),
    activitySummary: async (signal?: AbortSignal) =>
        (await apiClient.get<{ activeUsers: number; windowMinutes: number; generatedAt: string }>('/activity/admin-summary', { signal })).data,
    auditEvents: async (params: { page: number; size: number; action?: string; actor?: string; targetType?: string; targetId?: string; from?: string; to?: string; outcome?: string }, signal?: AbortSignal) =>
        (await apiClient.get<PageResponse<AuditEvent>>('/admin/audit-events', { params, signal })).data,
    validateLmi: async (items: readonly LmiItem[], signal: AbortSignal) =>
        void await apiClient.post('/admin/lmi/validate', { items }, { signal }),
    importLmi: async (items: LmiItem[], operationKey?: string) =>
        parseLmiResult((await apiClient.post<unknown>('/admin/lmi/import', { items },
            operationKey ? { headers: { 'Idempotency-Key': operationKey } } : undefined)).data),
    lmiRecords: async (params: { query: string; region: string; origin?: string; verification?: string; snapshotDate?: string; page: number; size: number; sort?: LmiSortKey; direction?: 'asc' | 'desc' }, signal?: AbortSignal) =>
        (await apiClient.get<PageResponse<AdminLmiRecord>>('/admin/lmi/records', { params, signal })).data,
    lmiProvenance: async (id: number, signal?: AbortSignal) =>
        (await apiClient.get<Record<string, string | number | null>>('/admin/lmi/records/' + id + '/provenance', { signal })).data,
    lmiRegions: async (signal?: AbortSignal) =>
        (await apiClient.get<string[]>('/admin/lmi/regions', { signal })).data,
    lmiRanking: async (params: { region: string; snapshotDate: string }, signal?: AbortSignal) =>
        (await apiClient.get<AdminLmiRecord[]>('/admin/lmi/ranking', { params, signal })).data,
    dataQuality: async (signal?: AbortSignal) =>
        (await apiClient.get<AdminDataQuality>('/admin/data-quality', { signal })).data,
    qualityIssues: async (params: { issue: QualityIssue; query: string; page: number }, signal?: AbortSignal) =>
        (await apiClient.get<PageResponse<QualityItem>>('/admin/data-quality/issues', { params, signal })).data,
    recommendationAnalytics: async (days: number, signal?: AbortSignal) =>
        (await apiClient.get<RecommendationAnalytics>('/admin/analytics/recommendations', { params: { days }, signal })).data,
    backendHealth: async (signal?: AbortSignal) =>
        (await apiClient.get<{ status: string }>(healthUrl, { signal })).data,
    users: async (params: {
        email?: string;
        role?: string;
        active?: boolean;
        page: number;
        size: number;
    }, signal?: AbortSignal) =>
        (await apiClient.get<PageResponse<AdminUser>>('/admin/users', { params, signal })).data,
    stats: async (signal?: AbortSignal) =>
        (await apiClient.get<Stats>('/admin/stats', { signal })).data,
    status: (id: number, active: boolean) => apiClient.patch(`/admin/users/${id}/status`, { active }),
    role: (id: number, role: AdminUser['role']) => apiClient.patch(`/admin/users/${id}/role`, { role }),

    occupations: async (query: string, page: number, signal?: AbortSignal, size = 10) =>
        (await apiClient.get<PageResponse<OccupationSummary>>('/occupations', {
            params: { query: query || undefined, page, size, sort: 'title,asc' }, signal,
        })).data,
    skills: async (signal?: AbortSignal) =>
        (await apiClient.get<SkillOption[]>('/skills', { signal })).data,
    occupationGroups: async (signal?: AbortSignal) =>
        (await apiClient.get<CatalogOption[]>('/admin/occupation-groups', { signal })).data,
    skillCategories: async (signal?: AbortSignal) =>
        (await apiClient.get<CatalogOption[]>('/admin/skill-categories', { signal })).data,
    occupationForEdit: async (id: number, signal?: AbortSignal) =>
        (await apiClient.get<OccupationInput>(`/admin/occupations/${id}`, { signal })).data,
    skillForEdit: async (id: number, signal?: AbortSignal) =>
        (await apiClient.get<SkillInput>(`/admin/skills/${id}`, { signal })).data,
    saveOccupation: (id: number | null, body: OccupationInput) => id === null
        ? apiClient.post<{ id: number; code: string; title: string }>('/admin/occupations', body)
        : apiClient.put<{ id: number; code: string; title: string }>(`/admin/occupations/${id}`, body),
    saveSkill: (id: number | null, body: SkillInput) => id === null
        ? apiClient.post('/admin/skills', body)
        : apiClient.put(`/admin/skills/${id}`, body),
    deleteOccupation: (id: number) => apiClient.delete(`/admin/occupations/${id}`),
    deleteSkill: (id: number) => apiClient.delete(`/admin/skills/${id}`),

    occupationSkills: async (id: number, signal?: AbortSignal) =>
        (await apiClient.get<OccupationSkillMapping[]>(`/admin/occupations/${id}/skills`, { signal })).data,
    assignSkill: (id: number, skillId: number, requirements: SkillRequirements) =>
        apiClient.post(`/admin/occupations/${id}/skills`, { skillId, ...requirements }),
    updateMapping: (id: number, skillId: number, requirements: SkillRequirements) =>
        apiClient.put(`/admin/occupations/${id}/skills/${skillId}`, requirements),
    removeMapping: (id: number, skillId: number) =>
        apiClient.delete(`/admin/occupations/${id}/skills/${skillId}`),
    occupationRegions: async (id: number, signal?: AbortSignal) =>
        (await apiClient.get<string[]>(`/occupations/${id}/lmi-regions`, { signal })).data,

    moderationSummary: async (signal?: AbortSignal) =>
        (await apiClient.get<ModerationSummary>('/admin/moderation/summary', { signal })).data,
    moderationCompanies: async (status?: ModerationStatus, signal?: AbortSignal) =>
        (await apiClient.get<CompanyModerationItem[]>('/admin/moderation/companies', {
            params: status ? { status } : undefined,
            signal,
        })).data,
    moderateCompany: (id: number, body: { action: ModerationAction; reason?: string }) =>
        apiClient.post<CompanyModerationItem>(`/admin/moderation/companies/${id}/decision`, body),
    moderationJobs: async (status?: ModerationStatus, signal?: AbortSignal) =>
        (await apiClient.get<JobModerationItem[]>('/admin/moderation/jobs', {
            params: status ? { status } : undefined,
            signal,
        })).data,
    moderateJob: (id: number, body: { action: ModerationAction; reason?: string }) =>
        apiClient.post<JobModerationItem>(`/admin/moderation/jobs/${id}/decision`, body),
};

export type ModerationStatus = 'PENDING' | 'APPROVED' | 'NEEDS_CHANGES' | 'REJECTED' | 'HIDDEN';
export type ModerationAction = 'APPROVE' | 'REQUEST_CHANGES' | 'REJECT' | 'HIDE';
export interface ModerationSummary {
    companiesPending: number; companiesApproved: number; companiesNeedsChanges: number;
    companiesRejected: number; companiesHidden: number;
    jobsPending: number; jobsApproved: number; jobsNeedsChanges: number;
    jobsRejected: number; jobsHidden: number;
}
export interface CompanyModerationItem {
    id: number; name: string; taxCode: string | null; website: string | null; industry: string | null;
    location: string | null; description: string | null; contactEmail: string | null;
    demo: boolean;
    moderationStatus: ModerationStatus; moderationReason: string | null;
    moderatedById: number | null; moderatedByLabel: string | null;
    moderatedAt: string | null; createdAt: string | null;
}
export interface JobModerationSkill {
    skillId: number; code: string; name: string; required: boolean;
}
export interface JobModerationItem {
    id: number; companyId: number; companyName: string; companyStatus: ModerationStatus;
    occupationId?: number | null; occupationTitle?: string | null;
    title: string; location: string | null; workMode: 'REMOTE' | 'HYBRID' | 'ONSITE';
    experienceLevel?: string | null;
    salaryMin: number | null; salaryMax: number | null;
    description: string | null; requirements: string | null;
    benefits?: string | null;
    applicationDeadline?: string | null;
    jobStatus?: 'OPEN' | 'CLOSED' | null;
    skills?: JobModerationSkill[];
    demo: boolean;
    moderationStatus: ModerationStatus; moderationReason: string | null;
    moderatedById: number | null; moderatedByLabel: string | null;
    moderatedAt: string | null; createdAt: string | null;
}

export interface AuditEvent {
    id: number; occurredAt: string; actorId: number; actorLabel: string; actionCode: string;
    targetType: string; targetId: string | null; outcome: 'SUCCESS'; summary: string;
}

export interface AdminLmiRecord {
    marketEvidence?: MarketEvidence | null;
    id: number;
    occupationId: number;
    occupationCode: string;
    occupationTitle: string;
    region: string;
    snapshotDate: string;
    demandScore: number;
    openJobPostingsCount: number | null;
    growthRatePct: number | null;
    competitiveIndex: number | null;
    updatedAt: string;
}

export type QualityIssue = 'OCCUPATION_WITHOUT_SKILLS' | 'OCCUPATION_WITHOUT_LMI' | 'SKILL_WITHOUT_OCCUPATIONS';
export interface QualityItem { id: number; code: string; label: string }
export interface AggregateCount { code: string | null; label: string | null; count: number }
export interface AdminDataQuality {
    occupationsWithoutSkills: number; occupationsWithoutLmi: number; unusedSkills: number;
    occupationGroups: AggregateCount[]; skillTypes: AggregateCount[]; lmiRecords: number;
    oldestSnapshot: string | null; newestSnapshot: string | null; generatedAt: string;
}
export interface RecommendationAnalytics {
    from: string; to: string; loggedResults: number; averageScore: number | null; topOccupations: AggregateCount[];
}

export function adminError(error: unknown): string {
    const e = error as {
        response?: {
            status?: number;
            data?: { message?: string; errors?: { field: string; reason: string }[] };
        };
        message?: string;
    } | null;
    const status = e?.response?.status;
    const data = e?.response?.data;
    if (status === 401) return 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.';
    if (status === 403) return 'Không có quyền thực hiện thao tác này.';
    const details = Array.isArray(data?.errors) ? data.errors.map(x => `${x.field}: ${x.reason}`).join(' · ') : '';
    const fallback = status === 404 ? 'Không tìm thấy dữ liệu.' : 'Không thể kết nối máy chủ.';
    return [data?.message || (status ? fallback : e?.message || fallback), details].filter(Boolean).join(' — ');
}

export type LmiSortKey = 'occupation' | 'region' | 'snapshotDate' | 'demandScore' | 'openJobPostings';
