import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient } from '../../../api/client';
import { useAuth } from '../../../hooks/useAuth';
import type { PageResponse } from '../../../types/api';
import { JobCard } from '../components/JobCard';
import { JobFilterBar } from '../components/JobFilterBar';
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
} from '../types/job.types';
import {
  buildJobSearchParams,
  parseJobFiltersFromParams,
} from '../utils/jobHelpers';
import styles from '../Jobs.module.css';

interface OccupationOption {
  id: number;
  title: string;
}

export default function JobListPage() {
  const { isAuthenticated, user } = useAuth();
  const isCandidate = isAuthenticated && user?.role === 'ROLE_CANDIDATE';
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseJobFiltersFromParams(searchParams), [searchParams]);

  const [data, setData] = useState<PageResponse<JobSummary> | null>(null);
  const [options, setOptions] = useState<JobFilterOptions | null>(null);
  const [occupations, setOccupations] = useState<OccupationOption[]>([]);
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
    void apiClient
      .get<PageResponse<{ id: number; title: string }>>('/occupations', {
        params: { page: 0, size: 100 },
        signal: controller.signal,
      })
      .then((res) => {
        if (!controller.signal.aborted) {
          setOccupations(res.data.content.map((item) => ({ id: item.id, title: item.title })));
        }
      })
      .catch(() => {
        // Non-blocking metadata request.
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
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
  }, [filters, reloadKey]);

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

      {isLoading ? (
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
