type Readiness = {
    enabled: boolean; busy: boolean; cron: string; nextRun: string | null;
    schedule?: { enabled: boolean; expression: string } | null;
    providers: { enabled: boolean }[];
};

export function syncDisabledReason(state: Readiness, provider: { enabled: boolean }, pending: boolean) {
    if (pending) return 'Đang gửi thao tác, vui lòng chờ hoàn tất.';
    if (!state.enabled) return 'Đồng bộ toàn hệ thống đang tắt (CAREERREC_DATA_SYNC_ENABLED).';
    if (!provider.enabled) return 'Nguồn chưa được bật trong cấu hình máy chủ.';
    if (state.busy) return 'Đang có lượt đồng bộ; chờ lượt hiện tại kết thúc.';
    return '';
}

export function schedulerReadiness(state: Readiness) {
    if (!state.enabled) return 'Lịch chưa có hiệu lực: công tắc đồng bộ toàn hệ thống đang tắt.';
    if (!state.providers.some(provider => provider.enabled)) return 'Lịch chưa có hiệu lực: chưa có nguồn khả dụng. Cần bật provider trong cấu hình máy chủ.';
    if (!(state.schedule?.enabled ?? state.cron !== '-')) return 'Lịch tự động đang tắt; vẫn có thể đồng bộ thủ công khi nguồn khả dụng.';
    if (!state.nextRun) return 'Chưa xác định được lần chạy kế tiếp từ máy chủ.';
    return 'Lịch có hiệu lực. Thời điểm kế tiếp là dự kiến, không xác nhận đang thu thập.';
}

export function describeSyncCron(expression: string) {
    const cron = expression.trim().replace(/\s+/g, ' ');
    if (cron === '-') return 'Tắt lịch tự động';
    const daily = /^0 (\d{1,2}) (\d{1,2}) \* \* \*$/.exec(cron);
    if (daily && +daily[1] < 60 && +daily[2] < 24)
        return `Hằng ngày lúc ${daily[2].padStart(2, '0')}:${daily[1].padStart(2, '0')} (giờ Việt Nam)`;
    if (cron === '0 0 * * * *') return 'Mỗi giờ, vào phút 00 (giờ Việt Nam)';
    if (cron === '0 */15 * * * *') return 'Mỗi 15 phút (giờ Việt Nam)';
    if (cron === '0 0 3 * * MON') return 'Thứ Hai hằng tuần lúc 03:00 (giờ Việt Nam)';
    return 'Lịch tùy chỉnh; máy chủ kiểm tra cron Spring sáu trường, trường giây bằng 0.';
}
