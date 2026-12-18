import { apiClient } from '../../api/client';
import type { OccupationSummary, PageResponse } from '../occupations/types/occupation.types';
import type {
    AdminUser, CatalogOption, LmiItem, OccupationInput, OccupationSkillMapping,
    SkillInput, SkillOption, SkillRequirements, Stats,
} from './model';
import { parseLmiResult } from './model';

export const adminApi = {
    heartbeat: (signal?: AbortSignal) => apiClient.post('/activity/heartbeat', undefined, { signal }),
    activitySummary: async (signal?: AbortSignal) =>
        (await apiClient.get<{ activeUsers: number; windowMinutes: number; generatedAt: string }>('/activity/admin-summary', { signal })).data,
    auditEvents: async (params: { page: number; size: number; action?: string; actor?: string; from?: string; to?: string; outcome?: string }, signal?: AbortSignal) =>
        (await apiClient.get<PageResponse<AuditEvent>>('/admin/audit-events', { params, signal })).data,
    importLmi: async (items: LmiItem[]) =>
        parseLmiResult((await apiClient.post<unknown>('/admin/lmi/import', { items })).data),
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
        ? apiClient.post('/admin/occupations', body)
        : apiClient.put(`/admin/occupations/${id}`, body),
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
};

export interface AuditEvent {
    id: number; occurredAt: string; actorId: number; actorLabel: string; actionCode: string;
    targetType: string; targetId: string | null; outcome: 'SUCCESS'; summary: string;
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
