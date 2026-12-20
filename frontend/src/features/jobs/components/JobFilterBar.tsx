import { useEffect, useState, type FormEvent } from 'react';
import type {
  ExperienceLevel,
  JobFilterOptions,
  JobSearchFilters,
  WorkMode,
} from '../types/job.types';
import {
  EXPERIENCE_LEVEL_LABELS,
  WORK_MODE_LABELS,
  validateSalaryFilter,
} from '../utils/jobHelpers';
import styles from '../Jobs.module.css';

interface OccupationOption {
  id: number;
  title: string;
}

interface JobFilterBarProps {
  filters: JobSearchFilters;
  options: JobFilterOptions | null;
  occupations: OccupationOption[];
  onApply: (next: JobSearchFilters) => void;
  onReset: () => void;
}

export function JobFilterBar({
  filters,
  options,
  occupations,
  onApply,
  onReset,
}: JobFilterBarProps) {
  const [keyword, setKeyword] = useState(filters.keyword ?? '');
  const [occupationId, setOccupationId] = useState(filters.occupationId ? String(filters.occupationId) : '');
  const [companyId, setCompanyId] = useState(filters.companyId ? String(filters.companyId) : '');
  const [industry, setIndustry] = useState(filters.industry ?? '');
  const [location, setLocation] = useState(filters.location ?? '');
  const [workMode, setWorkMode] = useState(filters.workMode ?? '');
  const [experienceLevel, setExperienceLevel] = useState(filters.experienceLevel ?? '');
  const [salaryMin, setSalaryMin] = useState(filters.salaryMin != null ? String(filters.salaryMin) : '');
  const [salaryMax, setSalaryMax] = useState(filters.salaryMax != null ? String(filters.salaryMax) : '');
  const [salaryError, setSalaryError] = useState<string | null>(null);

  useEffect(() => {
    setKeyword(filters.keyword ?? '');
    setOccupationId(filters.occupationId ? String(filters.occupationId) : '');
    setCompanyId(filters.companyId ? String(filters.companyId) : '');
    setIndustry(filters.industry ?? '');
    setLocation(filters.location ?? '');
    setWorkMode(filters.workMode ?? '');
    setExperienceLevel(filters.experienceLevel ?? '');
    setSalaryMin(filters.salaryMin != null ? String(filters.salaryMin) : '');
    setSalaryMax(filters.salaryMax != null ? String(filters.salaryMax) : '');
    setSalaryError(null);
  }, [filters]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const salaryCheck = validateSalaryFilter(salaryMin, salaryMax);
    if (salaryCheck.error) {
      setSalaryError(salaryCheck.error);
      return;
    }
    setSalaryError(null);
    onApply({
      keyword: keyword.trim() || undefined,
      occupationId: occupationId ? Number(occupationId) : undefined,
      companyId: companyId ? Number(companyId) : undefined,
      industry: industry || undefined,
      location: location.trim() || undefined,
      workMode: (workMode || undefined) as WorkMode | undefined,
      experienceLevel: (experienceLevel || undefined) as ExperienceLevel | undefined,
      salaryMin: salaryCheck.min,
      salaryMax: salaryCheck.max,
      page: 0,
      size: 12,
    });
  };

  return (
    <form className={styles.filterCard} onSubmit={handleSubmit} role="search" aria-label="Bộ lọc tìm việc làm">
      <div className={styles.filterGrid}>
        <label className={styles.field}>
          Từ khóa
          <input
            type="text"
            placeholder="Vị trí, kỹ năng, doanh nghiệp..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </label>

        <label className={styles.field}>
          Nghề nghiệp
          <select value={occupationId} onChange={(e) => setOccupationId(e.target.value)}>
            <option value="">Tất cả nghề nghiệp</option>
            {occupations.map((occ) => (
              <option key={occ.id} value={occ.id}>
                {occ.title}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          Doanh nghiệp
          <select value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
            <option value="">Tất cả doanh nghiệp</option>
            {(options?.companies ?? []).map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          Ngành nghề
          <select value={industry} onChange={(e) => setIndustry(e.target.value)}>
            <option value="">Tất cả ngành</option>
            {(options?.industries ?? []).map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          Địa điểm
          <input
            type="text"
            list="job-location-options"
            placeholder="TP. Hồ Chí Minh, Hà Nội..."
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <datalist id="job-location-options">
            {(options?.locations ?? []).map((loc) => (
              <option key={loc} value={loc} />
            ))}
          </datalist>
        </label>

        <label className={styles.field}>
          Hình thức làm việc
          <select value={workMode} onChange={(e) => setWorkMode(e.target.value)}>
            <option value="">Tất cả hình thức</option>
            {(options?.workModes ?? ['REMOTE', 'HYBRID', 'ONSITE']).map((mode) => (
              <option key={mode} value={mode}>
                {WORK_MODE_LABELS[mode]}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          Cấp bậc kinh nghiệm
          <select value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value)}>
            <option value="">Tất cả cấp bậc</option>
            {(options?.experienceLevels ?? ['INTERN', 'FRESHER', 'JUNIOR', 'MID', 'SENIOR', 'LEAD']).map(
              (level) => (
                <option key={level} value={level}>
                  {EXPERIENCE_LEVEL_LABELS[level]}
                </option>
              )
            )}
          </select>
        </label>

        <label className={styles.field}>
          Lương tối thiểu (VNĐ)
          <input
            type="number"
            min="0"
            step="1000000"
            placeholder="VD: 15000000"
            value={salaryMin}
            onChange={(e) => setSalaryMin(e.target.value)}
          />
        </label>

        <label className={styles.field}>
          Lương tối đa (VNĐ)
          <input
            type="number"
            min="0"
            step="1000000"
            placeholder="VD: 40000000"
            value={salaryMax}
            onChange={(e) => setSalaryMax(e.target.value)}
          />
        </label>
      </div>

      {salaryError && (
        <p className={styles.errorText} role="alert">
          {salaryError}
        </p>
      )}

      <div className={styles.filterFooter}>
        <p className={styles.filterHint}>
          Chỉ hiển thị tin đang mở, còn hạn và đã được duyệt. Khi lọc theo mức lương, các tin “Thỏa thuận” sẽ được loại trừ.
        </p>
        <div className={styles.heroActions}>
          <button type="button" className={styles.secondaryBtn} onClick={onReset}>
            Xóa bộ lọc
          </button>
          <button type="submit" className={styles.primaryBtn}>
            Áp dụng lọc
          </button>
        </div>
      </div>
    </form>
  );
}
