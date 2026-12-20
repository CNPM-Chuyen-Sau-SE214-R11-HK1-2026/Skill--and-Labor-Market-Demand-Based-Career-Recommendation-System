import type { BadgeTone } from '../components/common/Badge';

const RELEVANCE_HIGH_THRESHOLD = 0.75;
const RELEVANCE_MEDIUM_THRESHOLD = 0.45;

const PROFICIENCY_LABELS: Readonly<Record<string, string>> = {
  BEGINNER: 'Cơ bản',
  INTERMEDIATE: 'Trung cấp',
  ADVANCED: 'Nâng cao',
  EXPERT: 'Chuyên gia',
};

const IMPORTANCE_LABELS: Readonly<Record<string, string>> = {
  HIGH: 'Quan trọng: Cao',
  MEDIUM: 'Quan trọng: Trung bình',
  LOW: 'Quan trọng: Thấp',
  ESSENTIAL: 'Cốt lõi',
  CORE: 'Cốt lõi',
  OPTIONAL: 'Bổ trợ',
};

const PRIORITY_LABELS: Readonly<Record<string, string>> = {
  CRITICAL: 'Ưu tiên rất cao',
  HIGH: 'Ưu tiên cao',
  MEDIUM: 'Ưu tiên trung bình',
  LOW: 'Ưu tiên thấp',
};

const REGION_LABELS: Readonly<Record<string, string>> = {
  NATIONAL: 'Toàn quốc',
  HANOI: 'Hà Nội',
  HCMC: 'TP. Hồ Chí Minh',
  HO_CHI_MINH: 'TP. Hồ Chí Minh',
  DANANG: 'Đà Nẵng',
  DA_NANG: 'Đà Nẵng',
  NORTH: 'Miền Bắc',
  CENTRAL: 'Miền Trung',
  SOUTH: 'Miền Nam',
};

const WORK_MODE_LABELS: Readonly<Record<string, string>> = {
  ONSITE: 'Tại văn phòng',
  HYBRID: 'Linh hoạt (Hybrid)',
  REMOTE: 'Làm việc từ xa',
};

const ROLE_LABELS: Readonly<Record<string, string>> = {
  ROLE_CANDIDATE: 'Ứng viên',
  ROLE_ADMIN: 'Quản trị viên',
};

export function formatRoleLabel(role: string | null | undefined): string {
  const raw = role?.trim() ?? '';
  if (!raw) return 'Chưa xác định';
  return ROLE_LABELS[raw.toUpperCase()] ?? 'Chưa xác định';
}

export function getProficiencyLabel(level: string | null | undefined): string {
  const raw = level?.trim() ?? '';
  if (!raw) return '';
  return PROFICIENCY_LABELS[raw.toUpperCase()] ?? raw;
}

export function formatProficiencyLabel(level: string | null | undefined): string {
  const label = getProficiencyLabel(level);
  return label ? `Trình độ: ${label}` : '';
}

export function formatImportanceLabel(importance: string | null | undefined): string {
  const raw = importance?.trim() ?? '';
  if (!raw) return '';
  return IMPORTANCE_LABELS[raw.toUpperCase()] ?? raw;
}

export function formatPriorityLabel(priority: string | null | undefined): string {
  const raw = priority?.trim() ?? '';
  if (!raw) return '';
  return PRIORITY_LABELS[raw.toUpperCase()] ?? `Ưu tiên: ${raw}`;
}

export function getPriorityTone(priority: string | null | undefined): BadgeTone {
  switch (priority?.trim().toUpperCase()) {
    case 'CRITICAL':
    case 'HIGH':
      return 'danger';
    case 'MEDIUM':
      return 'warning';
    case 'LOW':
      return 'info';
    default:
      return 'neutral';
  }
}

export function formatRegionLabel(region: string | null | undefined): string {
  const raw = region?.trim() ?? '';
  if (!raw) return 'Chưa cập nhật';
  return REGION_LABELS[raw.toUpperCase()] ?? raw;
}

export function formatWorkModeLabel(mode: string | null | undefined): string {
  const raw = mode?.trim() ?? '';
  if (!raw) return 'Chưa chọn';
  return WORK_MODE_LABELS[raw.toUpperCase()] ?? raw;
}

export function formatRelevanceLabel(weight: number | null | undefined): string | null {
  if (typeof weight !== 'number' || !Number.isFinite(weight)) {
    return null;
  }
  if (weight >= RELEVANCE_HIGH_THRESHOLD) {
    return 'Mức liên quan: Cao';
  }
  if (weight >= RELEVANCE_MEDIUM_THRESHOLD) {
    return 'Mức liên quan: Trung bình';
  }
  return 'Mức liên quan: Thấp';
}
