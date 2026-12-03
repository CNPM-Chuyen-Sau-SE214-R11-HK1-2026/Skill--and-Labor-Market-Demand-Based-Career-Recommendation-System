import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/common/Alert';
import { Button } from '../../../components/common/Button';
import { LoadingSpinner } from '../../../components/common/LoadingSpinner';
import { SaveOccupationButton } from '../../profile/components/SaveOccupationButton';
import { useRecommendationHistory } from '../hooks/useRecommendationHistory';
import styles from '../../../layouts/CandidateTools.module.css';

export default function RecommendationHistoryPage() {
  const [params, setParams] = useSearchParams();
  const rawPage = params.get('page') ?? '0';
  const page = /^\d+$/.test(rawPage) && Number.isSafeInteger(Number(rawPage)) ? Number(rawPage) : 0;
  const { data, isLoading, error, reload } = useRecommendationHistory(page);
  const goToPage = (next: number) => setParams(previous => {
    const updated = new URLSearchParams(previous);
    updated.set('page', String(next));
    return updated;
  });
  return <div className={`container ${styles.page}`}>
    <header className={styles.panel}>
      <h1>Lịch sử gợi ý nghề nghiệp</h1>
      <p className={styles.muted}>Điểm khớp và số kỹ năng thiếu tại thời điểm nhận gợi ý, sắp xếp mới nhất trước.</p>
      <div className={styles.actions}><Link to="/recommendations">Xem gợi ý mới</Link><Link to="/profile/saved">Nghề đã lưu</Link></div>
    </header>
    <p className={styles.muted}>Xem lại Skill Gap sẽ phân tích theo hồ sơ kỹ năng hiện tại; kết quả có thể khác lịch sử.</p>
    {isLoading ? <LoadingSpinner text="Đang tải lịch sử gợi ý..." /> : error ?
      <section className={styles.panel}><Alert type="error" message={error} /><Button onClick={reload}>Thử lại</Button></section> : data && <>
        {data.content.length === 0 ? <section className={styles.panel}>
          <h2>{page === 0 ? 'Bạn chưa có lịch sử gợi ý' : 'Trang này chưa có kết quả'}</h2>
          <p>Nhận gợi ý nghề nghiệp để bắt đầu theo dõi hành trình của bạn.</p>
          {page > 0 ? <Button onClick={() => goToPage(0)}>Về trang đầu</Button> : <Link to="/recommendations">Khám phá gợi ý phù hợp</Link>}
        </section> : <>
          <p aria-live="polite">{data.totalElements} kết quả</p>
          <div className={styles.list}>{data.content.map(item => <article key={item.id} className={styles.panel}>
            <div className={styles.row}><div><p className={styles.muted}>{item.occupationCode}{item.groupName ? ` · ${item.groupName}` : ''}</p><h2>{item.occupationTitle}</h2></div>
              <strong className={styles.score}>{item.matchScore.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}/100</strong></div>
            <p>Còn thiếu <strong>{item.skillGapCount}</strong> kỹ năng</p>
            <p className={styles.muted}>Gợi ý lúc <time dateTime={item.recommendationDate}>{new Date(item.recommendationDate).toLocaleString('vi-VN')}</time></p>
            <div className={styles.actions}>
              <Link to={`/recommendations/${item.occupationId}/skill-gap`}>Xem lại Skill Gap →</Link>
              <SaveOccupationButton occupationId={item.occupationId} occupationTitle={item.occupationTitle} />
            </div>
          </article>)}</div>
        </>}
        {data.totalPages > 1 && <nav className={styles.pagination} aria-label="Phân trang lịch sử gợi ý">
          <Button variant="outline" disabled={page === 0} onClick={() => goToPage(page - 1)}>Trang trước</Button>
          <span aria-live="polite">Trang {page + 1} / {data.totalPages}</span>
          <Button variant="outline" disabled={data.last || page + 1 >= data.totalPages} onClick={() => goToPage(page + 1)}>Trang sau</Button>
        </nav>}
      </>}
  </div>;
}
