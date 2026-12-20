import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { useAuth } from '../../../hooks/useAuth';
import type { PageResponse } from '../../../types/api';
import { JobCard } from '../components/JobCard';
import { JobFilterBar } from '../components/JobFilterBar';
import { useSavedJobs } from '../context/SavedJobsContext';
import {
  extractJobErrorMessage,
  getJobFilterOptions,
  isJobRequestAborted,
  searchJobs,
} from '../services/jobService';
import type {
  JobFilterOptions,
  JobSearchFilters,
  JobSummary,
  OccupationFilterOption,
} from '../types/job.types';
import {
  buildJobSearchParams,
  inspectJobSearchParams,
} from '../utils/jobHelpers';
import styles from '../Jobs.module.css';

export default function JobListPage() {
  const { isAuthenticated, user } = useAuth();
  const isCandidate = isAuthenticated && user?.role === 'ROLE_CANDIDATE';
  const savedJobs = useSavedJobs();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    filters,
    warnings: urlWarnings,
    salaryError: urlSalaryError,
  } = useMemo(() => inspectJobSearchParams(searchParams), [searchParams]);

  const [data, setData] = useState<PageResponse<JobSummary> | null>(null);
  const [options, setOptions] = useState<JobFilterOptions | null>(null);
  const [extraOccupation, setExtraOccupation] = useState<OccupationFilterOption | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void getJobFilterOptions(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setOptions(res);
      })
      .catch(() => {
        // Non-blocking: search still works without dropdown metadata.
      });
    return () => controller.abort();
  }, []);

  // If the URL carries an occupationId (e.g. from FR-28) not yet in eligible job filters,
  // fetch just that single occupation record so the dropdown never misses it or truncates at 100.
  useEffect(() => {
    const targetId = filters.occupationId;
    if (!targetId || options?.occupations?.some((occ) => occ.id === targetId)) {
      setExtraOccupation(null);
      return;
    }
    const controller = new AbortController();
    void apiClient
      .get<{ id: number; code: string; title: string }>(`/occupations/${targetId}`, {
        signal: controller.signal,
      })
      .then((res) => {
        if (!controller.signal.aborted && res.data?.id) {
          setExtraOccupation({ id: res.data.id, code: res.data.code, title: res.data.title });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setExtraOccupation(null);
      });
    return () => controller.abort();
  }, [filters.occupationId, options]);

  const occupations = useMemo(() => {
    const base = options?.occupations ?? [];
    if (extraOccupation && !base.some((occ) => occ.id === extraOccupation.id)) {
      return [...base, extraOccupation];
    }
    return base;
  }, [options, extraOccupation]);

  useEffect(() => {
    if (urlSalaryError) {
      setLoading(false);
      setData(null);
      setError(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void searchJobs(filters, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setData(res);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted && !isJobRequestAborted(cause)) {
          setError(extractJobErrorMessage(cause, 'Không thể tải danh sách việc làm.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filters, urlSalaryError, reloadKey]);

  const applyFilters = (next: JobSearchFilters) => {
    setSearchParams(buildJobSearchParams(next));
  };

  const resetFilters = () => {
    setSearchParams({});
  };

  const changePage = (page: number) => {
    applyFilters({ ...filters, page });
  };

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div>
          <h1 className={styles.heroTitle}>Tìm kiếm việc làm</h1>
          <p className={styles.heroSubtitle}>
            Khám phá các vị trí tuyển dụng đang mở, đã được kiểm duyệt và còn hạn ứng tuyển. Bạn có thể lọc theo nghề nghiệp, doanh nghiệp, ngành, địa điểm, hình thức làm việc, cấp bậc và mức lương.
          </p>
        </div>
        <div className={styles.heroActions}>
          {isCandidate && (
            <>
              <Link to="/jobs/recommended" className={styles.primaryBtn}>
                Việc làm gợi ý
              </Link>
              <Link to="/profile/saved-jobs" className={styles.secondaryBtn}>
                Việc làm đã lưu
              </Link>
            </>
          )}
        </div>
      </header>

      <JobFilterBar
        filters={filters}
        options={options}
        occupations={occupations}
        onApply={applyFilters}
        onReset={resetFilters}
      />

      {urlWarnings.length > 0 && (
        <div className={styles.infoBanner} role="status">
          {urlWarnings.map((warning) => (
            <p key={warning} className={styles.filterHint}>
              {warning}
            </p>
          ))}
        </div>
      )}

      {isCandidate && savedJobs.error && (
        <div className={styles.noticeBanner} role="alert">
          <p className={styles.errorText}>
            Không thể xác định trạng thái việc làm đã lưu: {savedJobs.error}
          </p>
          <button type="button" className={styles.secondaryBtn} onClick={savedJobs.reload}>
            Tải lại trạng thái lưu
          </button>
        </div>
      )}

      {urlSalaryError ? (
        <section className={styles.stateCard} role="alert">
          <h2 className={styles.sectionHeading}>Khoảng lương trong liên kết không hợp lệ</h2>
          <p className={styles.errorText}>{urlSalaryError}</p>
          <button type="button" className={styles.secondaryBtn} onClick={resetFilters}>
            Xóa bộ lọc
          </button>
        </section>
      ) : isLoading ? (
        <section className={styles.stateCard} role="status" aria-busy="true">
          <p>Đang tải danh sách việc làm…</p>
        </section>
      ) : error ? (
        <section className={styles.stateCard} role="alert">
          <h2 className={styles.sectionHeading}>Không thể tải việc làm</h2>
          <p className={styles.errorText}>{error}</p>
          <button type="button" className={styles.secondaryBtn} onClick={() => setReloadKey((k) => k + 1)}>
            Thử lại
          </button>
        </section>
      ) : data && data.totalPages > 0 && (filters.page ?? 0) >= data.totalPages ? (
        <section className={styles.stateCard}>
          <h2 className={styles.sectionHeading}>Trang yêu cầu vượt quá tổng số trang</h2>
          <p className={styles.meta}>
            Hiện có tổng cộng <strong>{data.totalPages}</strong> trang kết quả cho bộ lọc này.
          </p>
          <button type="button" className={styles.primaryBtn} onClick={() => changePage(0)}>
            Về trang 1
          </button>
        </section>
      ) : !data || data.content.length === 0 ? (
        <section className={styles.stateCard}>
          <h2 className={styles.sectionHeading}>Chưa tìm thấy việc làm phù hợp</h2>
          <p className={styles.meta}>Hãy thử nới lỏng từ khóa hoặc xóa bớt tiêu chí lọc để xem thêm tin đang tuyển.</p>
          <button type="button" className={styles.secondaryBtn} onClick={resetFilters}>
            Xóa bộ lọc
          </button>
        </section>
      ) : (
        <>
          <p className={styles.meta}>
            Hiển thị <strong>{data.content.length}</strong> / <strong>{data.totalElements}</strong> tin tuyển dụng đang mở
          </p>
          <div className={styles.grid}>
            {data.content.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
          {data.totalPages > 1 && (
            <nav className={styles.heroActions} aria-label="Phân trang danh sách việc làm">
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={data.pageNumber <= 0}
                onClick={() => changePage(data.pageNumber - 1)}
              >
                ‹ Trang trước
              </button>
              <span className={styles.meta}>
                Trang {data.pageNumber + 1} / {data.totalPages}
              </span>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={data.last}
                onClick={() => changePage(data.pageNumber + 1)}
              >
                Trang sau ›
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
