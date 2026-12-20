const actionLabels: Record<string, string> = {
    USER_STATUS_CHANGED: 'Đổi trạng thái tài khoản', USER_ROLE_CHANGED: 'Đổi vai trò',
    OCCUPATION_CREATED: 'Tạo nghề nghiệp', OCCUPATION_UPDATED: 'Cập nhật nghề nghiệp', OCCUPATION_DELETED: 'Xóa nghề nghiệp',
    SKILL_CREATED: 'Tạo kỹ năng', SKILL_UPDATED: 'Cập nhật kỹ năng', SKILL_DELETED: 'Xóa kỹ năng',
    OCCUPATION_SKILL_ASSIGNED: 'Gán kỹ năng cho nghề', OCCUPATION_SKILL_UPDATED: 'Cập nhật yêu cầu kỹ năng',
    OCCUPATION_SKILL_REMOVED: 'Gỡ kỹ năng khỏi nghề', LMI_BATCH_IMPORTED: 'Nhập lô dữ liệu thị trường',
    DATA_PUBLICATION_CREATED: 'Xuất bản dữ liệu nguồn', DATA_PUBLICATION_ROLLED_BACK: 'Hoàn tác xuất bản dữ liệu',
    DATA_SYNC_STARTED: 'Bắt đầu đồng bộ nguồn',
    DATA_SYNC_SUCCEEDED: 'Đồng bộ hoàn tất',
    DATA_SYNC_FAILED: 'Đồng bộ thất bại',
    DATA_SYNC_CANCEL_REQUESTED: 'Yêu cầu hủy đồng bộ',
    DATA_SYNC_CANCELLED: 'Đã hủy đồng bộ',
    DATA_SYNC_SCHEDULE_CHANGED: 'Đổi lịch đồng bộ',
    DATA_SYNC_OBSERVATION_REJECTED: 'Từ chối quan sát nguồn',
    MODERATION_COMPANY_APPROVE: 'Duyệt doanh nghiệp',
    MODERATION_COMPANY_REQUEST_CHANGES: 'Yêu cầu chỉnh sửa doanh nghiệp',
    MODERATION_COMPANY_REJECT: 'Từ chối doanh nghiệp',
    MODERATION_COMPANY_HIDE: 'Ẩn doanh nghiệp',
    MODERATION_JOB_APPROVE: 'Duyệt tin tuyển dụng',
    MODERATION_JOB_REQUEST_CHANGES: 'Yêu cầu chỉnh sửa tin tuyển dụng',
    MODERATION_JOB_REJECT: 'Từ chối tin tuyển dụng',
    MODERATION_JOB_HIDE: 'Ẩn tin tuyển dụng',
};
export const auditActions = Object.keys(actionLabels);
export const actionLabel = (code: string) => actionLabels[code] ?? 'Thao tác khác';
const targets: Record<string, string> = { USER: 'Tài khoản', OCCUPATION: 'Nghề nghiệp', SKILL: 'Kỹ năng',
    OCCUPATION_SKILL: 'Ánh xạ kỹ năng', LMI_BATCH: 'Lô dữ liệu thị trường', DATA_PUBLICATION: 'Lượt xuất bản',
    DATA_SYNC_RUN: 'Lượt đồng bộ', DATA_SYNC_OBSERVATION: 'Quan sát nguồn', DATA_SYNC_SCHEDULE: 'Lịch đồng bộ',
    COMPANY: 'Doanh nghiệp', JOB_POSTING: 'Tin tuyển dụng' };
export const auditTargets = Object.keys(targets);
export const targetLabel = (type: string) => targets[type] ?? 'Đối tượng khác';

const roles: Record<string, string> = { ROLE_ADMIN: 'Quản trị viên', ROLE_CANDIDATE: 'Ứng viên' };
const enabled: Record<string, string> = { true: 'Được phép truy cập', false: 'Đã khóa' };

export function auditSummary(action: string, summary: string) {
    if (action === 'USER_ROLE_CHANGED') {
        return summary.replace(/^((?:.* · )?(?:Vai trò:\s*)?)(ROLE_ADMIN|ROLE_CANDIDATE)(\s*→\s*)(ROLE_ADMIN|ROLE_CANDIDATE)$/,
            (_, prefix: string, from: string, arrow: string, to: string) => prefix + roles[from] + arrow + roles[to]);
    }
    if (action === 'USER_STATUS_CHANGED') {
        return summary.replace(/^((?:.* · )?(?:Trạng thái truy cập:\s*)?)(true|false)(\s*→\s*)(true|false)$/i,
            (_, prefix: string, from: string, arrow: string, to: string) =>
                prefix + enabled[from.toLowerCase()] + arrow + enabled[to.toLowerCase()]);
    }
    if (action === 'OCCUPATION_SKILL_ASSIGNED' || action === 'OCCUPATION_SKILL_UPDATED') {
        const offset = summary.lastIndexOf(' · ') + 3;
        const prefix = offset > 2 ? summary.slice(0, offset) : '';
        return prefix + summary.slice(prefix.length).replace(/bắt buộc (true|false)\b/gi, (_, value: string) =>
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
