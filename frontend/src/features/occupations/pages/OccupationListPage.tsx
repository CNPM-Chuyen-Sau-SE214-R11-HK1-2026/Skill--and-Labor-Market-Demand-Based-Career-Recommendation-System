import { useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import '../occupationTheme.css';
import '../occupations.css';
import { useEffect, useState } from 'react';
import { OccupationCard } from '../components/OccupationCard';
import { SearchBar } from '../components/SearchBar';
import { EmptyState, ErrorState, PaginationControl, PageShell, Spinner } from '../components/OccupationUi';
import { getOccupationGroups, getOccupations } from '../services/occupationService';
import { getApiErrorMessage } from '../utils/apiError';
import type { OccupationGroupOption, OccupationSummary, PageResponse } from '../types/occupation.types';

const PAGE_SIZE = 9;
const DEFAULT_SORT = 'title,asc';
const SORT_OPTIONS = [DEFAULT_SORT, 'demandScore,desc', 'title,desc'];

function readPositiveInteger(value: string | null): number | undefined {
  if (!value || !/^[1-9]\d*$/.test(value)) return undefined;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : undefined;
}

export default function OccupationListPage() {
  const [params, setParams] = useSearchParams();
  const { key: navigationKey } = useLocation();
  const navigationType = useNavigationType();
  const groupId = readPositiveInteger(params.get('groupId'));
  const requestedSort = params.get('sort');
  const sort = requestedSort && SORT_OPTIONS.includes(requestedSort) ? requestedSort : DEFAULT_SORT;
  const requestedPage = readPositiveInteger(params.get('page')) ?? 0;
  const page = requestedPage <= Math.floor(2_147_483_647 / PAGE_SIZE) ? requestedPage : 0;
  const submittedQuery = params.get('q') ?? '';
  const [groups, setGroups] = useState<OccupationGroupOption[]>([]);
  const [groupError, setGroupError] = useState('');
  const [groupRevision, setGroupRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setGroupError('');
    getOccupationGroups(controller.signal).then(data => {
      if (!controller.signal.aborted) setGroups(data);
    }).catch(error => {
      if (!controller.signal.aborted) setGroupError(getApiErrorMessage(error));
    });
    return () => controller.abort();
  }, [groupRevision]);
  const [query, setQuery] = useState(submittedQuery);
  useEffect(() => setQuery(submittedQuery), [submittedQuery]);
  useEffect(() => {
    if (navigationType === 'POP') setQuery(submittedQuery);
  }, [navigationKey, navigationType, submittedQuery]);

  function updateFilters(values: Record<string, string | number | undefined>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined || value === '') next.delete(key);
      else next.set(key, String(value));
    }
    if (next.toString() !== params.toString()) {
      // Commit each filter navigation before the next control reads the URL.
      setParams(next, { flushSync: true });
    }
  }

  const [result, setResult] = useState<PageResponse<OccupationSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    getOccupations({ query: submittedQuery, page, size: PAGE_SIZE, groupId, sort }, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) setResult(response);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(getApiErrorMessage(cause));
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [submittedQuery, page, sort, groupId, reloadKey]);

  function handleSearch() {
    const keyword = query.trim();
    setQuery(keyword);
    updateFilters({ q: keyword, page: undefined });
  }

  return <PageShell>
    <header className="explorer-hero">
      <div className="hero-copy">
        <h1>Khám phá nghề nghiệp</h1>
        <p>Tra cứu mức lương, kỹ năng cần có và nhu cầu tuyển dụng của từng nghề.</p>
      </div>
      {groupError && <div role="alert">Không tải được nhóm nghề. {groupError} <button onClick={() => setGroupRevision(n => n + 1)}>Thử lại</button></div>}
      <SearchBar groups={groups} groupId={groupId} onGroup={value => updateFilters({ groupId: value, page: undefined })}
        sort={sort} onSort={value => updateFilters({ sort: value === DEFAULT_SORT ? undefined : value, page: undefined })}
        value={query} onChange={setQuery} onSubmit={handleSearch}
        onClear={() => { setQuery(''); updateFilters({ q: undefined, page: undefined }); }} />
    </header>
    <section className="catalog-section">
      <div className="catalog-heading"><h2>Danh mục nghề nghiệp</h2>
        {!loading && !error && result && <span className="result-count" role="status">{result.totalElements.toLocaleString('vi-VN')} nghề nghiệp</span>}
      </div>
      {loading ? <Spinner label="Đang tải danh mục nghề nghiệp..." /> : error ? <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} /> :
        result && result.content.length > 0 ? <>
          <div className="occupation-grid">{result.content.map((occupation) => <OccupationCard key={occupation.id} occupation={occupation} />)}</div>
          <PaginationControl page={page} totalPages={result.totalPages} onChange={value => updateFilters({ page: value || undefined })} />
        </> : page > 0 ? <>
          <EmptyState title="Trang này không có kết quả" description="Quay về trang đầu để xem danh mục với bộ lọc hiện tại." />
          <button type="button" className="button" onClick={() => updateFilters({ page: undefined })}>Về trang đầu</button>
        </> : <EmptyState title="Không tìm thấy nghề nghiệp phù hợp" description="Thử thay đổi từ khóa tìm kiếm hoặc xóa bộ lọc để xem toàn bộ danh mục." />}
    </section>
  </PageShell>;
}
