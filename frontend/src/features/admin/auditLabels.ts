const actionLabels: Record<string, string> = {
    USER_STATUS_CHANGED: 'Đổi trạng thái tài khoản', USER_ROLE_CHANGED: 'Đổi vai trò',
    OCCUPATION_CREATED: 'Tạo nghề nghiệp', OCCUPATION_UPDATED: 'Cập nhật nghề nghiệp', OCCUPATION_DELETED: 'Xóa nghề nghiệp',
    SKILL_CREATED: 'Tạo kỹ năng', SKILL_UPDATED: 'Cập nhật kỹ năng', SKILL_DELETED: 'Xóa kỹ năng',
    OCCUPATION_SKILL_ASSIGNED: 'Gán kỹ năng cho nghề', OCCUPATION_SKILL_UPDATED: 'Cập nhật yêu cầu kỹ năng',
    OCCUPATION_SKILL_REMOVED: 'Gỡ kỹ năng khỏi nghề', LMI_BATCH_IMPORTED: 'Nhập lô dữ liệu thị trường',
};
export const actionLabel = (code: string) => actionLabels[code] ?? 'Thao tác khác';
export const targetLabel = (type: string) => ({ USER: 'Tài khoản', OCCUPATION: 'Nghề nghiệp', SKILL: 'Kỹ năng', OCCUPATION_SKILL: 'Ánh xạ kỹ năng', LMI_BATCH: 'Lô dữ liệu thị trường' }[type] ?? 'Đối tượng khác');

const roles: Record<string, string> = { ROLE_ADMIN: 'Quản trị viên', ROLE_CANDIDATE: 'Ứng viên' };
const enabled: Record<string, string> = { true: 'Được phép truy cập', false: 'Đã khóa' };

export function auditSummary(action: string, summary: string) {
    if (action === 'USER_ROLE_CHANGED') return summary.replace(/\bROLE_(ADMIN|CANDIDATE)\b/g, code => roles[code]);
    if (action === 'USER_STATUS_CHANGED') return summary.replace(/\b(true|false)\b/gi, value => enabled[value.toLowerCase()]);
    if (action === 'OCCUPATION_SKILL_ASSIGNED' || action === 'OCCUPATION_SKILL_UPDATED') {
        return summary.replace(/bắt buộc (true|false)\b/gi, (_, value: string) =>
            value.toLowerCase() === 'true' ? 'bắt buộc' : 'tùy chọn');
    }
    return summary;
}

export function auditDateBounds(from: string, to: string) {
    if (from && to && from > to) return { error: 'Từ ngày phải trước hoặc bằng đến ngày.' };
    const start = from ? new Date(`${from}T00:00:00`) : undefined;
    const end = to ? new Date(`${to}T00:00:00`) : undefined;
    if ((start && !Number.isFinite(start.getTime())) || (end && !Number.isFinite(end.getTime()))) {
        return { error: 'Ngày lọc không hợp lệ.' };
    }
    if (end) end.setDate(end.getDate() + 1);
    return { from: start?.toISOString(), to: end?.toISOString() };
}
