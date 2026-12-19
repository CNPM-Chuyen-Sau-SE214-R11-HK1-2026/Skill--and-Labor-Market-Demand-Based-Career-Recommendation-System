export function mutationFeedback(operation: string, error: unknown, reason: string) {
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (!status || status === 408 || status >= 500) {
        return `Chưa xác nhận kết quả ${operation}. ${reason} Hãy kiểm tra dữ liệu hiện tại trước khi gửi lại.`;
    }
    return `Không thể ${operation}. ${reason}`;
}
