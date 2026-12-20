import { useAuth } from '../../../hooks/useAuth';
import { SaveOccupationButton } from '../../profile/components/SaveOccupationButton';
import { ComparisonChoice } from '../../recommendations/components/ComparisonSelection';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Card } from '../../../components/common/Card';
import { ROLE_CANDIDATE } from '../../../routes/roleRouting';
import { LmiChart } from '../components/LmiChart';
import { useOccupationDetail } from '../hooks/useOccupationDetail';
import type { OccupationDetail, OccupationSkill } from '../types/occupation.types';
import { formatRatioPercent, formatVndRange } from '../../../utils/formatters';
import '../occupationTheme.css';
import styles from './OccupationDetailPage.module.css';

function salaryLabel({ min, max, currency }: OccupationDetail['salaryRange']) {
  return formatVndRange(min, max, currency);
}

function SkillGroup({ title, skills, core = false }: {
  title: string;
  skills: OccupationSkill[];
  core?: boolean;
}) {
  return (
    <section className={styles.skillGroup}>
      <h3>{title}</h3>
      {skills.length > 0 ? (
        <ul className={styles.skills}>
          {[...skills].sort((first, second) => (second.weight ?? -1) - (first.weight ?? -1)).map((skill) => (
            <li className={core ? styles.coreSkill : undefined} key={skill.skillId}>
              <div className={styles.skillInfo}>
                <strong>{skill.skillName}</strong>
                <span>{skill.weight === null ? 'Chưa đánh giá' : formatRatioPercent(skill.weight)}</span>
              </div>
              {skill.weight !== null && (
                <meter min={0} max={1} value={skill.weight} aria-label={`Mức liên quan ${skill.skillName}`} />
              )}
            </li>
          ))}
        </ul>
      ) : <p className={styles.muted}>Chưa có kỹ năng trong nhóm này.</p>}
    </section>
  );
}

function DetailContent({ id }: { id: number | null }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const isCandidate = isAuthenticated && user?.role === ROLE_CANDIDATE;
  const { state, retry } = useOccupationDetail(id);

  if (state.status === 'loading') {
    return (
      <div role="status" aria-busy="true" className={styles.loading}>
        <span>Đang tải thông tin nghề nghiệp…</span>
        <div className={styles.skeleton} aria-hidden="true" />
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    );
  }

  if (state.status === 'notFound') {
    return (
      <div className={styles.state}>
        <h1>404 · Không tìm thấy nghề nghiệp</h1>
        <p>Kiểm tra mã nghề hoặc chọn một nghề trong danh mục.</p>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className={styles.state} role="alert">
        <h1>Không thể tải thông tin nghề nghiệp</h1>
        <p>{state.message}</p>
        <button type="button" onClick={retry}>Thử lại</button>
      </div>
    );
  }

  const { data } = state;
  const skills = data.skills ?? [];
  const required = skills.filter((skill) => skill.importanceType === 'ESSENTIAL' || skill.importanceType === 'CORE');
  const optional = skills.filter((skill) => skill.importanceType === 'OPTIONAL');
  const unclassified = skills.filter((skill) => !required.includes(skill) && !optional.includes(skill));

  return (
    <div className={styles.content}>
      <header className={styles.hero}>
        <div>
          <div className={styles.category}>
            <span>{data.groupName}</span>
            <span>{data.code}</span>
          </div>
          <h1>{data.title}</h1>
          <div className="career-actions">
            <Link to={`/jobs?occupationId=${data.id}`}>Xem việc làm liên quan</Link>
            {isCandidate ? (
              <>
                <SaveOccupationButton occupationId={data.id} occupationTitle={data.title} />
                <ComparisonChoice id={data.id} title={data.title} />
                <Link to={`/recommendations/${data.id}/skill-gap`}>Phân tích kỹ năng</Link>
              </>
            ) : !isAuthenticated ? (
              <Link className={styles.guestAction} to="/login" state={{ from: location }}>
                Đăng nhập để lưu / so sánh
              </Link>
            ) : null}
          </div>
        </div>
        <div className={styles.salary}>
          <span>Mức lương tham chiếu</span>
          <strong>{data.salaryRange ? salaryLabel(data.salaryRange) : 'Chưa cập nhật'}</strong>
        </div>
      </header>
      <Card as="section" className={styles.description}>
        <h2>Mô tả công việc</h2>
        <p>{data.description?.trim() || 'Chưa có mô tả công việc.'}</p>
      </Card>
      <LmiChart occupationId={data.id} />
      <Card as="section" className={styles.skillCard}>
        <h2>Kỹ năng yêu cầu</h2>
        <div className={styles.skillGroups}>
          <SkillGroup title="Kỹ năng cốt lõi · Bắt buộc" skills={required} core />
          <SkillGroup title="Kỹ năng bổ trợ · Tùy chọn" skills={optional} />
          {unclassified.length > 0 && <SkillGroup title="Kỹ năng chưa phân loại" skills={unclassified} />}
        </div>
      </Card>
    </div>
  );
}

export default function OccupationDetailPage() {
  const { id } = useParams<'id'>();
  const parsed = id && /^\d+$/.test(id) ? Number(id) : NaN;
  const occupationId = Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;

  return (
    <div className="occ-theme">
      <div className={styles.page}>
        <Link to="/occupations" className={styles.backLink}><span aria-hidden="true">←</span> Quay lại danh mục nghề nghiệp</Link>
        <DetailContent key={occupationId} id={occupationId} />
      </div>
    </div>
  );
}
