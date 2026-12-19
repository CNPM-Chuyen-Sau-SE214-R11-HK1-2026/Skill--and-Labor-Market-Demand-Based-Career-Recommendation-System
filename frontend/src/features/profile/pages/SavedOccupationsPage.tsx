import { useOccupationDetail } from '../../occupations/hooks/useOccupationDetail';
import { ComparisonChoice } from '../../recommendations/components/ComparisonSelection';
import { Link } from 'react-router-dom';
import { Alert } from '../../../components/common/Alert';
import { Button } from '../../../components/common/Button';
import { LoadingSpinner } from '../../../components/common/LoadingSpinner';
import { SaveOccupationButton } from '../components/SaveOccupationButton';
import { useSavedOccupations } from '../context/SavedOccupationsContext';
import styles from '../../../layouts/CandidateTools.module.css';

function SavedDemand({ id }: { id: number }) {
  const { state } = useOccupationDetail(id);
  const demand = state.status === 'ready' ? state.data.marketIndicators?.demandScore : null;
  return <span className="career-demand">{demand != null ? 'Nhu cầu ' + demand + '/100' : state.status === 'loading' ? 'Đang tải nhu cầu…' : 'Chưa có điểm nhu cầu'}</span>;
}

export default function SavedOccupationsPage() {
  const { items, isLoading, error, pendingIds, reload } = useSavedOccupations();
  return <div className={`container ${styles.page}`}>
    <header className={styles.panel}>
      <h1>Nghề đã lưu</h1>
      <p className={styles.muted}>Những nghề bạn quan tâm, sắp xếp mới lưu trước.</p>
      <div className={styles.actions}><Link to="/profile">Hồ sơ &amp; Kỹ năng</Link><Link to="/recommendations">Gợi ý nghề nghiệp</Link>
        <Button variant="outline" disabled={isLoading || pendingIds.size > 0} onClick={reload}>Tải lại danh sách</Button></div>
    </header>
    {isLoading ? <LoadingSpinner text="Đang tải nghề đã lưu..." /> : error ?
      <section className={styles.panel}><Alert type="error" message={error} /><Button onClick={reload}>Thử lại</Button></section> :
      items.length === 0 ? <section className={styles.panel}>
        <h2>Bạn chưa lưu nghề nào</h2><p>Lưu những nghề bạn quan tâm từ gợi ý hoặc phân tích kỹ năng để xem lại tại đây.</p>
        <Link to="/recommendations">Tìm nghề phù hợp</Link>
      </section> : <>
        <p aria-live="polite">{items.length} nghề đã lưu</p>
        <div className={styles.savedGrid}>{items.map(item => <article key={item.occupationId} className={styles.panel}>
          <div className="career-title"><h2>{item.occupationTitle}</h2><SavedDemand id={item.occupationId} /></div>
          <p className={styles.muted}>{item.industry}</p>
          <p className={styles.muted}>Đã lưu lúc <time dateTime={item.savedAt}>{new Date(item.savedAt).toLocaleString('vi-VN')}</time></p>
          <div className={styles.actions}>
            <Link to={`/occupations/${item.occupationId}`}>Chi tiết nghề</Link>
            <Link to={`/recommendations/${item.occupationId}/skill-gap`}>Xem Skill Gap</Link>
            <Link to={`/recommendations/compare?ids=${item.occupationId}`}>Chọn để so sánh</Link>
            <ComparisonChoice id={item.occupationId} title={item.occupationTitle} />
            <SaveOccupationButton occupationId={item.occupationId} occupationTitle={item.occupationTitle} />
          </div>
        </article>)}</div>
      </>}
  </div>;
}
