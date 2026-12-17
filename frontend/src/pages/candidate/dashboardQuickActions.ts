import type { UserRole } from '../../types/auth';

export interface DashboardQuickAction {
  to: string;
  title: string;
  description: string;
}

export const CANDIDATE_QUICK_ACTIONS: readonly DashboardQuickAction[] = [
  {
    to: '/profile',
    title: 'Cập nhật hồ sơ & kỹ năng',
    description: 'Điền nguyện vọng nghề nghiệp và khai báo mức độ thành thạo kỹ năng.',
  },
  {
    to: '/recommendations',
    title: 'Xem Top 10 gợi ý nghề nghiệp',
    description: 'Nhận bảng xếp hạng nghề nghiệp phù hợp theo kỹ năng và nhu cầu thị trường.',
  },
  {
    to: '/occupations',
    title: 'Khám phá danh mục nghề nghiệp',
    description: 'Tra cứu mức lương, kỹ năng yêu cầu và xu hướng tuyển dụng theo khu vực.',
  },
  {
    to: '/profile/saved',
    title: 'Nghề đã lưu',
    description: 'Xem lại danh sách các nghề nghiệp bạn đã đánh dấu quan tâm.',
  },
  {
    to: '/recommendations/history',
    title: 'Lịch sử gợi ý',
    description: 'Theo dõi các lần gợi ý trước đây và kiểm tra lại khoảng cách kỹ năng.',
  },
];

export const ADMIN_QUICK_ACTIONS: readonly DashboardQuickAction[] = [
  {
    to: '/admin',
    title: 'Tổng quan quản trị',
    description: 'Theo dõi số liệu hệ thống và truy cập các công cụ quản trị viên.',
  },
  {
    to: '/admin/users',
    title: 'Quản lý người dùng',
    description: 'Tra cứu tài khoản ứng viên, quản trị viên và cập nhật trạng thái hoạt động.',
  },
  {
    to: '/admin/taxonomy',
    title: 'Quản lý danh mục nghề & kỹ năng',
    description: 'Chỉnh sửa nghề nghiệp, nhóm nghề, kỹ năng chuẩn hóa và trọng số yêu cầu.',
  },
  {
    to: '/admin/lmi',
    title: 'Quản lý dữ liệu thị trường (LMI)',
    description: 'Cập nhật chỉ số nhu cầu tuyển dụng, mức tăng trưởng và cạnh tranh theo khu vực.',
  },
  {
    to: '/occupations',
    title: 'Khám phá danh mục nghề nghiệp',
    description: 'Xem trước trang công khai của danh mục nghề nghiệp và biểu đồ LMI.',
  },
];

/**
 * Returns dashboard quick actions permitted for the signed-in user's role.
 */
export function getDashboardQuickActions(
  role?: UserRole | null
): readonly DashboardQuickAction[] {
  if (role === 'ROLE_ADMIN') {
    return ADMIN_QUICK_ACTIONS;
  }
  return CANDIDATE_QUICK_ACTIONS;
}
