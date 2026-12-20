import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useCandidateSkills } from '../../features/profile/hooks/useCandidateSkills';
import { useSavedOccupations } from '../../features/profile/context/SavedOccupationsContext';
import { SaveOccupationButton } from '../../features/profile/components/SaveOccupationButton';
import { useRecommendations } from '../../features/recommendations/hooks/useRecommendations';
import { useComparisonSelection, comparisonUrl } from '../../features/recommendations/components/ComparisonSelection';
import { getDashboardQuickActions } from './dashboardQuickActions';
import { formatScore } from '../../utils/formatters';
import styles from './DashboardPage.module.css';

const posters = [
  ['HIỂU MÌNH. CHỌN HƯỚNG ĐI.', 'Một hồ sơ. Nhiều hướng đi phù hợp.', 'Đối chiếu kỹ năng với yêu cầu nghề và nhu cầu thị trường. Biết mình đang ở đâu, cần phát triển điều gì.', '/recommendations', 'Khám phá gợi ý của bạn', '/profile', 'Cập nhật hồ sơ'],
  ['HỒ SƠ KỸ NĂNG', 'Bạn vừa học được kỹ năng mới?', 'Thêm kỹ năng vào hồ sơ để xem những nghề phù hợp với những gì bạn làm được hôm nay.', '/profile', 'Bổ sung kỹ năng', '/recommendations', 'Xem gợi ý'],
  ['SO SÁNH NGHỀ', 'Đặt các lựa chọn cạnh nhau.', 'Chọn từ hai đến bốn nghề để đối chiếu kỹ năng cần có và nhu cầu thị trường.', '/occupations', 'Chọn nghề để so sánh', '/profile/saved', 'Xem nghề đã lưu'],
] as const;

function Posters() {
  const [active, setActive] = useState(0);
  const [interaction, setInteraction] = useState(0);
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let timer: number;
    function schedule() {
      clearTimeout(timer);
      if (document.hidden || motion.matches) return;
      timer = window.setTimeout(() => {
        if (!panel.current?.querySelector('a:focus, :focus-visible')) {
          setActive((i) => (i + 1) % posters.length);
        }
        schedule();
      }, 5000);
    }
    schedule();
    motion.addEventListener('change', schedule);
    document.addEventListener('visibilitychange', schedule);
    return () => {
      clearTimeout(timer);
      motion.removeEventListener('change', schedule);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [interaction]);

  function select(index: number) {
    setActive((index + posters.length) % posters.length);
    setInteraction((n) => n + 1);
  }

  return (
    <section
      ref={panel}
      className={styles.poster}
      aria-label="Poster hướng nghiệp"
      data-slide={active}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          select(active - 1);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          select(active + 1);
        }
      }}
    >
      <div className={styles.slides}>
        {posters.map(([label, title, body, url, action, other, secondary], i) => (
          <div
            key={label}
            className={styles.slide}
            style={{ visibility: active === i ? 'visible' : 'hidden' }}
            aria-hidden={active !== i}
          >
            <small>{label}</small>
            <h2>{title}</h2>
            <p>{body}</p>
            <div className={styles.buttons}>
              <Link to={url} className={styles.posterPrimaryBtn}>
                {action}
              </Link>
              <Link to={other} className={styles.posterSecondaryBtn}>
                {secondary}
              </Link>
            </div>
          </div>
        ))}
      </div>

      <div className={styles.posterControls}>
        <button
          type="button"
          className={styles.posterNavBtn}
          onClick={() => select(active - 1)}
          aria-label="Poster trước"
          title="Poster trước"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <div className={styles.dots} role="group" aria-label="Chọn poster">
          {posters.map(([label], i) => (
            <button
              key={label}
              type="button"
              aria-label={'Xem poster ' + label}
              title={'Xem poster ' + label}
              aria-pressed={active === i}
              onClick={() => select(i)}
            />
          ))}
        </div>
        <button
          type="button"
          className={styles.posterNavBtn}
          onClick={() => select(active + 1)}
          aria-label="Poster tiếp theo"
          title="Poster tiếp theo"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      </div>
    </section>
  );
}

function SuggestedCareers() {
  const { recommendations, isLoading, error, reload } = useRecommendations(2, 'preview');
  if (isLoading) return <p>Đang tải gợi ý…</p>;
  if (error) {
    return (
      <p role="alert">
        {error} <button onClick={reload}>Thử lại</button>
      </p>
    );
  }
  if (!recommendations.length) return <p>Chưa có gợi ý phù hợp với hồ sơ.</p>;
  return (
    <div className={styles.jobs}>
      {recommendations.map((item) => (
        <article className={styles.card} key={item.occupationId}>
          <h3>{item.occupationTitle}</h3>
          <p>{item.groupName}</p>
          <p>
            Khớp kỹ năng <strong>{formatScore(item.scoreBreakdown.skillMatchPct)}%</strong>
          </p>
          <progress max={100} value={item.scoreBreakdown.skillMatchPct} aria-label="Khớp kỹ năng" />
          <small>
            Điểm tổng hợp {formatScore(item.finalScore)}/100 · Nhu cầu {formatScore(item.scoreBreakdown.demandScore)}/100
          </small>
          <Link to={'/recommendations/' + item.occupationId + '/skill-gap'}>Xem kỹ năng còn thiếu</Link>
          <SaveOccupationButton occupationId={item.occupationId} occupationTitle={item.occupationTitle} />
        </article>
      ))}
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const skills = useCandidateSkills();
  const saved = useSavedOccupations();
  const { ids } = useComparisonSelection();
  const quickActions = getDashboardQuickActions(user?.role);

  return (
    <div className={'container ' + styles.dashboard}>
      <h1>Chào {user?.fullName}.</h1>
      <p>Xem nghề phù hợp với hồ sơ và chọn kỹ năng bạn muốn phát triển.</p>

      <div className={styles.columns}>
        <Posters />
        <div className={styles.sideStack}>
          <section className={styles.card}>
            <h2>Hồ sơ kỹ năng</h2>
            {skills.isLoading ? (
              <p>Đang tải kỹ năng…</p>
            ) : skills.error ? (
              <p role="alert">
                {skills.error} <button onClick={skills.reload}>Thử lại</button>
              </p>
            ) : (
              <>
                <p className={styles.skillMetric}>
                  <b className={styles.count}>{skills.skills.length}</b>
                  <span>kỹ năng đã khai báo</span>
                </p>
                {skills.skills.length > 0 ? (
                  <div className={styles.chips}>
                    {skills.skills.slice(0, 5).map((skill) => (
                      <span key={skill.skillId}>{skill.skillName}</span>
                    ))}
                  </div>
                ) : (
                  <p className={styles.emptyHint}>
                    Thêm kỹ năng để nhận gợi ý nghề nghiệp phù hợp với năng lực của bạn.
                  </p>
                )}
              </>
            )}
            <Link className={styles.cardAction} to="/profile">
              Xem và bổ sung kỹ năng
            </Link>
          </section>

          <section className={styles.card}>
            <h2>Nghề bạn quan tâm</h2>
            <div className={styles.interestRows}>
              <Link className={styles.row} to="/profile/saved">
                <span>Nghề đã lưu</span>
                <b className={styles.rowBadge}>
                  {saved.isLoading || saved.error ? '—' : saved.items.length}
                </b>
              </Link>
              <Link className={styles.row} to={comparisonUrl(ids)}>
                <span>Nghề đã chọn so sánh</span>
                <b className={styles.rowBadge}>{ids.length}</b>
              </Link>
              <Link className={`${styles.row} ${styles.rowExplore}`} to="/occupations">
                <span>Khám phá thêm nghề</span>
                <span className={styles.rowArrow} aria-hidden="true">
                  →
                </span>
              </Link>
            </div>
          </section>
        </div>
      </div>

      <section className={styles.suggestedSection}>
        <div className={styles.heading}>
          <h2>Những hướng đi dành cho bạn</h2>
          <Link to="/recommendations">Xem tất cả gợi ý</Link>
        </div>
        {skills.isLoading ? (
          <p>Đang tải hồ sơ kỹ năng…</p>
        ) : skills.error ? (
          <p>Hãy tải lại hồ sơ kỹ năng để xem gợi ý.</p>
        ) : skills.skills.length ? (
          <SuggestedCareers />
        ) : (
          <Link to="/profile">Khai báo kỹ năng để nhận gợi ý</Link>
        )}
      </section>

      <section className={styles.quickActions} aria-labelledby="dashboard-quick-actions">
        <h2 id="dashboard-quick-actions">Lối tắt nhanh</h2>
        <ul className={styles.quickActionsList}>
          {quickActions.map((action) => (
            <li key={action.to} className={styles.quickActionItem}>
              <Link
                to={action.to}
                className={styles.quickActionLink}
                title={`${action.title} — ${action.description}`}
              >
                <span className={styles.quickActionTitle} title={action.title}>
                  {action.title}
                </span>
                <span className={styles.quickActionDesc} title={action.description}>
                  {action.description}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
