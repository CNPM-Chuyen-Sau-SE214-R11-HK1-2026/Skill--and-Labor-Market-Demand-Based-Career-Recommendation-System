import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/common/Alert';
import { Button } from '../../../components/common/Button';
import { LoadingSpinner } from '../../../components/common/LoadingSpinner';
import { getOccupationDetail, getOccupations } from '../../occupations/services/occupationService';
import type { OccupationSummary } from '../../occupations/types/occupation.types';
import { extractRecommendationErrorMessage, parseOccupationId } from '../services/recommendationService';
import styles from '../../../layouts/CandidateTools.module.css';

/** Selection only until the W5-T1 compare contract is supplied. No guessed API or comparison scores. */
export default function CompareOccupationsPage() {
  const [params, setParams] = useSearchParams();
  const selection = params.get('ids') ?? '';
  const ids = useMemo(() => [...new Set(selection.split(',').map(parseOccupationId).filter((id): id is number => id !== null))], [selection]);
  const [names, setNames] = useState<Record<number, string>>({});
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<OccupationSummary[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void getOccupations({ query: submittedQuery, page, size: 6 }, controller.signal).then(result => {
      if (!controller.signal.aborted) {
        setItems(result.content);
        setTotalPages(result.totalPages);
      }
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(extractRecommendationErrorMessage(cause, 'Không thể tải danh mục nghề.'));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [submittedQuery, page, revision]);

  useEffect(() => {
    const controller = new AbortController();
    setSelectionError(null);
    void Promise.allSettled(ids.map(id => getOccupationDetail(id, controller.signal))).then(results => {
      if (controller.signal.aborted) return;
      const resolved: Record<number, string> = {};
      for (const result of results) {
        if (result.status === 'fulfilled') resolved[result.value.id] = result.value.title;
        else setSelectionError('Một số nghề đã chọn không tải được. Hãy bỏ chọn và tìm lại nghề trong danh mục.');
      }
      setNames(resolved);
    });
    return () => controller.abort();
  }, [ids]);

  const updateSelection = (next: number[]) => setParams(previous => {
    const updated = new URLSearchParams(previous);
    if (next.length) updated.set('ids', next.join(','));
    else updated.delete('ids');
    return updated;
  });
  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSubmittedQuery(query.trim());
    setPage(0);
    setRevision(value => value + 1);
  };

  return <div className={`container ${styles.page}`}>
    <header className={styles.panel}>
      <h1>So sánh nghề nghiệp</h1>
      <p className={styles.muted}>Tìm và chọn những nghề bạn muốn cân nhắc.</p>
      <div className={styles.actions}><Link to="/recommendations">Gợi ý nghề nghiệp</Link><Link to="/profile/saved">Nghề đã lưu</Link></div>
    </header>
    <section className={styles.panel} aria-label="Trạng thái tính năng so sánh">
      <h2>So sánh chi tiết chưa khả dụng</h2>
      <p>Bạn có thể chọn nghề và xem phân tích kỹ năng từng nghề. Kết quả so sánh sẽ có khi tính năng được mở.</p>
      <Button disabled>So sánh chi tiết</Button>
    </section>
    {ids.length > 0 && <section className={styles.panel} aria-label="Nghề đã chọn">
      <h2>Nghề đã chọn ({ids.length})</h2>
      {selectionError && <Alert type="error" message={selectionError} />}
      <ul className={styles.selection}>{ids.map(id => <li key={id}>
        <Link to={`/occupations/${id}`}>{names[id] ?? `Nghề #${id}`}</Link>
        <Button variant="outline" aria-label={`Bỏ chọn ${names[id] ?? `nghề ${id}`}`} onClick={() => updateSelection(ids.filter(value => value !== id))}>Bỏ chọn</Button>
      </li>)}</ul>
    </section>}
    <section className={styles.panel}>
      <form className={styles.search} onSubmit={submitSearch}>
        <label htmlFor="compare-query">Tìm nghề nghiệp<input id="compare-query" value={query} onChange={event => setQuery(event.target.value)} placeholder="Nhập tên nghề..." /></label>
        <Button type="submit">Tìm kiếm</Button>
      </form>
    </section>
    {isLoading ? <LoadingSpinner text="Đang tải danh mục nghề..." /> : error ?
      <section className={styles.panel}><Alert type="error" message={error} /><Button onClick={() => setRevision(value => value + 1)}>Thử lại</Button></section> :
      items.length === 0 ? <section className={styles.panel}><p>Không tìm thấy nghề phù hợp với từ khóa.</p></section> :
      <div className={styles.list}>{items.map(item => <article className={styles.panel} key={item.id}>
        <p className={styles.muted}>{item.code}{item.groupName ? ` · ${item.groupName}` : ''}</p><h2>{item.title}</h2>
        <div className={styles.actions}>
          <Button variant="outline" aria-pressed={ids.includes(item.id)} onClick={() => {
            setNames(previous => ({ ...previous, [item.id]: item.title }));
            updateSelection(ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id]);
          }}>{ids.includes(item.id) ? 'Bỏ chọn nghề' : 'Chọn nghề'}</Button>
          <Link to={`/recommendations/${item.id}/skill-gap`}>Xem Skill Gap</Link>
        </div>
      </article>)}</div>}
    {!isLoading && !error && totalPages > 1 && <nav className={styles.pagination} aria-label="Phân trang chọn nghề">
      <Button variant="outline" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Trang trước</Button>
      <span>Trang {page + 1} / {totalPages}</span>
      <Button variant="outline" disabled={page + 1 >= totalPages} onClick={() => setPage(value => value + 1)}>Trang sau</Button>
    </nav>}
  </div>;
}
