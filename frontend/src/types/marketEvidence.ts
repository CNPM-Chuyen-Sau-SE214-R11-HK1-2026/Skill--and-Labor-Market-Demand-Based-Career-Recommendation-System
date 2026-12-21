export interface MarketEvidence {
  origin: string;
  status: string;
  region: string | null;
  observationDate: string | null;
  windowDays: number | null;
  fallbackRegion: boolean;
}

const regions: Record<string, string> = {
  NATIONAL: 'Toàn quốc', HCMC: 'TP. Hồ Chí Minh', HANOI: 'Hà Nội', DANANG: 'Đà Nẵng',
};

export function marketEvidenceLabel(evidence?: MarketEvidence | null): string {
  if (!evidence) return '';
  if (evidence.status === 'UNAVAILABLE') return 'Chưa có dữ liệu thị trường cho nghề này';
  const source = evidence.origin === 'SAMPLE'
    ? 'TechJobs.vn · Mẫu tin tuyển dụng đã xuất bản; điểm chuẩn hóa thí điểm, không đại diện toàn quốc'
    : evidence.origin === 'SYNTHETIC' ? 'Dữ liệu tổng hợp minh họa (seed), không phải thống kê thị trường'
    : evidence.origin === 'MANUAL' ? 'Nhập thủ công · Chưa xác minh nguồn gốc'
    : 'Dữ liệu có sẵn · Chưa xác định và xác minh nguồn';
  const date = evidence.observationDate?.split('-').reverse().join('/');
  return [
    source,
    evidence.region && (regions[evidence.region] ?? evidence.region),
    evidence.windowDays && date ? `${evidence.windowDays} ngày đến ${date}` : date,
    evidence.status === 'STALE' && 'Dữ liệu đã cũ',
    evidence.fallbackRegion && 'Dùng dữ liệu từ vùng khác',
  ].filter(Boolean).join(' · ');
}
