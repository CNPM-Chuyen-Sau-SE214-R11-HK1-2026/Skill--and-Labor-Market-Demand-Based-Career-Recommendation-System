import { marketEvidenceLabel } from '../../../types/marketEvidence';
import { useComparisonSelection } from '../components/ComparisonSelection';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert } from '../../../components/common/Alert';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { LoadingSpinner } from '../../../components/common/LoadingSpinner';
import { SaveOccupationButton } from '../../profile/components/SaveOccupationButton';
import { getOccupationDetail, getOccupations } from '../../occupations/services/occupationService';
import type { OccupationSummary } from '../../occupations/types/occupation.types';
import { useOccupationComparison } from '../hooks/useOccupationComparison';
import {
  COMPARE_MAX_OCCUPATIONS,
  COMPARE_MIN_OCCUPATIONS,
  extractRecommendationErrorMessage,
  parseOccupationId,
} from '../services/recommendationService';
import type {
  CareerComparisonItem,
  MatchedSkillItem,
  MissingSkillItem,
} from '../types/recommendation.types';
import styles from '../../../layouts/CandidateTools.module.css';

const numberFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

function formatScore(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function formatWeight(weight: number | null | undefined): string | null {
  if (typeof weight !== 'number' || !Number.isFinite(weight)) return null;
  return weight.toFixed(2);
}

/** Nullable salary stays "Chưa có dữ liệu"; never substitute 0, never assert a pay period. */
function formatSalary(value: number | null | undefined, currency: string): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Chưa có dữ liệu';
  return `${numberFormatter.format(value)} ${currency}`;
}

function formatSnapshotDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function priorityTone(priority: string): 'danger' | 'warning' | 'info' | 'neutral' {
  switch (priority.toUpperCase()) {
    case 'CRITICAL':
    case 'HIGH':
      return 'danger';
    case 'MEDIUM':
      return 'warning';
    case 'LOW':
      return 'info';
    default:
      return 'neutral';
  }
}

function formatPriorityLabel(priority: string): string {
  switch (priority.toUpperCase()) {
    case 'CRITICAL':
      return 'Ưu tiên rất cao';
    case 'HIGH':
      return 'Ưu tiên cao';
    case 'MEDIUM':
      return 'Ưu tiên trung bình';
    case 'LOW':
      return 'Ưu tiên thấp';
    default:
      return `Ưu tiên: ${priority}`;
  }
}

function formatImportanceLabel(importance: string): string {
  switch (importance.toUpperCase()) {
    case 'HIGH':
      return 'Quan trọng: Cao';
    case 'MEDIUM':
      return 'Quan trọng: Trung bình';
    case 'LOW':
      return 'Quan trọng: Thấp';
    case 'ESSENTIAL':
      return 'Cốt lõi';
    case 'OPTIONAL':
      return 'Bổ trợ';
    default:
      return importance;
  }
}

function formatProficiencyLabel(level: string): string {
  switch (level.toUpperCase()) {
    case 'BEGINNER':
      return 'Trình độ: Cơ bản';
    case 'INTERMEDIATE':
      return 'Trình độ: Trung cấp';
    case 'ADVANCED':
      return 'Trình độ: Nâng cao';
    case 'EXPERT':
      return 'Trình độ: Chuyên gia';
    default:
      return `Trình độ: ${level}`;
  }
}

function MatchedSkillList({ skills }: { skills: MatchedSkillItem[] }) {
  if (skills.length === 0) {
    return <p className={styles.muted}>Chưa có kỹ năng nào trong hồ sơ khớp với nghề này.</p>;
  }
  return (
    <ul className={styles.skillList}>
      {skills.map(skill => {
        const weight = formatWeight(skill.importanceWeight);
        return (
          <li key={skill.skillId}>
            <span className={styles.skillName}>{skill.name}</span>
            <span className={styles.skillBadges}>
              {skill.userProficiency && <Badge tone="success">{formatProficiencyLabel(skill.userProficiency)}</Badge>}
              {skill.requiredImportance && <Badge tone="info">{formatImportanceLabel(skill.requiredImportance)}</Badge>}
              {weight !== null && <Badge tone="neutral">Trọng số {weight}</Badge>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function MissingSkillList({ skills }: { skills: MissingSkillItem[] }) {
  if (skills.length === 0) {
    return <p className={styles.muted}>Không còn kỹ năng nào thiếu trong nhóm này.</p>;
  }
  return (
    <ul className={styles.skillList}>
      {skills.map(skill => {
        const weight = formatWeight(skill.importanceWeight);
        return (
          <li key={skill.skillId}>
            <span className={styles.skillName}>{skill.name}</span>
            <span className={styles.skillBadges}>
              {skill.priority && <Badge tone={priorityTone(skill.priority)}>{formatPriorityLabel(skill.priority)}</Badge>}
              {skill.requiredImportance && <Badge tone="info">{formatImportanceLabel(skill.requiredImportance)}</Badge>}
              {weight !== null && <Badge tone="neutral">Trọng số {weight}</Badge>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Comparison table: one column per selected occupation, one row per backend
 * criterion. Scrolls horizontally inside its own region so the page never
 * overflows at 375px / 768px / 1366px+.
 */
function ComparisonTable({ items }: { items: CareerComparisonItem[] }) {
  return (
    <div
      className={styles.tableScroll}
      role="region"
      aria-label="Bảng so sánh nghề nghiệp, cuộn ngang nếu nội dung rộng"
      tabIndex={0}
    >
      <table className={styles.compareTable}>
        <thead>
          <tr>
            <th scope="col">Tiêu chí</th>
            {items.map(item => (
              <th scope="col" key={item.occupationId}>
                <Link to={`/occupations/${item.occupationId}`}>{item.occupationTitle}</Link>
                <span className={styles.muted}>
                  {item.groupName}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Điểm tổng hợp (0–100)</th>
            {items.map(item => (
              <td key={item.occupationId}>
                <span className={styles.score}>{formatScore(item.finalScore)}</span>
                <span className={styles.muted}> / 100</span>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">
              Tỷ lệ khớp kỹ năng
              <span className={styles.muted}>Khớp kỹ năng có trọng số, không phải điểm tổng hợp</span>
            </th>
            {items.map(item => (
              <td key={item.occupationId}>
                <span className={styles.score}>{formatScore(item.matchPercentage)}%</span>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Phân rã điểm</th>
            {items.map(item => (
              <td key={item.occupationId}>
                <dl className={styles.metricList}>
                  <div>
                    <dt>Khớp kỹ năng</dt>
                    <dd>{formatScore(item.scoreBreakdown.skillMatchPct)}%</dd>
                  </div>
                  <div>
                    <dt>Nhu cầu thị trường</dt>
                    <dd>{formatScore(item.scoreBreakdown.demandScore)}</dd>
                  </div>
                  <div>
                    <dt>Khớp nguyện vọng</dt>
                    <dd>{formatScore(item.scoreBreakdown.preferenceMatchPct)}%</dd>
                  </div>
                </dl>
                {item.scoreBreakdown.formula && (
                  <p className={styles.muted}>Công thức: {item.scoreBreakdown.formula}</p>
                )}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Kỹ năng đã khớp</th>
            {items.map(item => (
              <td key={item.occupationId}>
                <p className={styles.cellCount}>{item.matchedSkills.length} kỹ năng</p>
                <MatchedSkillList skills={item.matchedSkills} />
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Kỹ năng cốt lõi còn thiếu</th>
            {items.map(item => (
              <td key={item.occupationId}>
                <p className={styles.cellCount}>{item.missingEssentialSkills.length} kỹ năng</p>
                <MissingSkillList skills={item.missingEssentialSkills} />
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Kỹ năng bổ trợ còn thiếu</th>
            {items.map(item => (
              <td key={item.occupationId}>
                <p className={styles.cellCount}>{item.missingOptionalSkills.length} kỹ năng</p>
                <MissingSkillList skills={item.missingOptionalSkills} />
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Chỉ số thị trường (LMI)</th>
            {items.map(item => (
              <td key={item.occupationId}>
                {item.lmi ? (
                  <dl className={styles.metricList}>
                    <div>
                      <dt>Khu vực</dt>
                      <dd>{item.lmi.region}</dd>
                    </div>
                    <div>
                      <dt>Điểm nhu cầu</dt>
                      <dd>{item.lmi.demandScore === null ? 'Chưa có dữ liệu' : formatScore(item.lmi.demandScore)}</dd>
                    </div>
                    <div>
                      <dt>Tăng trưởng</dt>
                      <dd>{item.lmi.growthRatePct === null ? 'Chưa có dữ liệu' : `${formatScore(item.lmi.growthRatePct)}%`}</dd>
                    </div>
                    <div>
                      <dt>Vị trí đang tuyển</dt>
                      <dd>{item.lmi.openJobPostingsCount === null ? 'Chưa có dữ liệu' : numberFormatter.format(item.lmi.openJobPostingsCount)}</dd>
                    </div>
                    <div>
                      <dt>Cập nhật</dt>
                      <dd>{formatSnapshotDate(item.lmi.snapshotDate)}</dd>
                    </div>
                    {item.lmi.marketEvidence && (
                      <div className={styles.marketEvidence}>
                        <dt>Nguồn và phạm vi</dt>
                        <dd>{marketEvidenceLabel(item.lmi.marketEvidence)}</dd>
                      </div>
                    )}
                  </dl>
                ) : (
                  <>
                    <p>Chưa có dữ liệu thị trường</p>
                    <p className={styles.muted}>
                      Điểm nhu cầu trong phân rã là giá trị trung tính mặc định (50), không phải dữ liệu thị trường thật.
                    </p>
                  </>
                )}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Mức lương tham khảo</th>
            {items.map(item => (
              <td key={item.occupationId}>
                <dl className={styles.metricList}>
                  <div>
                    <dt>Mức khởi điểm</dt>
                    <dd>{formatSalary(item.salary.entry, item.salary.currency)}</dd>
                  </div>
                  <div>
                    <dt>Mức tầm trung</dt>
                    <dd>{formatSalary(item.salary.mid, item.salary.currency)}</dd>
                  </div>
                </dl>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Thao tác</th>
            {items.map(item => (
              <td key={item.occupationId}>
                <div className={styles.cellActions}>
                  <SaveOccupationButton occupationId={item.occupationId} occupationTitle={item.occupationTitle} />
                  <Link to={`/recommendations/${item.occupationId}/skill-gap`}>Xem Skill Gap</Link>
                  <Link to={`/occupations/${item.occupationId}`}>Chi tiết nghề</Link>
                </div>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/**
 * MP-66 (W6-T2): selection page wired to the real GET /recommendations/compare
 * (FR-18, W5-T1). Selection lives in the URL (?ids=1,2,3), normalized to
 * unique positive IDs capped at COMPARE_MAX_OCCUPATIONS. No mock fallback.
 */
export default function CompareOccupationsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const selection = params.get('ids') ?? '';
  const ids = useMemo(() => {
    const unique = [...new Set(selection.split(',').map(parseOccupationId).filter((id): id is number => id !== null))];
    return unique.slice(0, COMPARE_MAX_OCCUPATIONS);
  }, [selection]);
  const { setIds } = useComparisonSelection();
  useEffect(() => { setIds(ids); }, [ids, setIds]);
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

  const {
    comparison,
    isLoading: isComparing,
    isNoSkillsError,
    noSkillsMessage,
    isInvalidParameter,
    invalidParameterMessage,
    isNotFound,
    notFoundMessage,
    error: compareError,
    reload: reloadComparison,
  } = useOccupationComparison(ids);

  // Keep the URL canonical: unique positive IDs, capped at the 4-occupation limit.
  useEffect(() => {
    const normalized = ids.join(',');
    if (normalized === selection) return;
    setParams(previous => {
      const updated = new URLSearchParams(previous);
      if (normalized) updated.set('ids', normalized);
      else updated.delete('ids');
      return updated;
    }, { replace: true });
  }, [ids, selection, setParams]);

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

  const toggleSelection = (item: OccupationSummary) => {
    setNames(previous => ({ ...previous, [item.id]: item.title }));
    if (ids.includes(item.id)) {
      updateSelection(ids.filter(id => id !== item.id));
    } else if (ids.length < COMPARE_MAX_OCCUPATIONS) {
      updateSelection([...ids, item.id]);
    }
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setSubmittedQuery(query.trim());
    setPage(0);
    setRevision(value => value + 1);
  };

  const isSelectionComplete = ids.length >= COMPARE_MIN_OCCUPATIONS && ids.length <= COMPARE_MAX_OCCUPATIONS;
  const isAtLimit = ids.length >= COMPARE_MAX_OCCUPATIONS;

  return <div className={`container ${styles.page}`}>
    <header className={styles.panel}>
      <h1>So sánh nghề nghiệp</h1>
      <p className={styles.muted}>
        Chọn từ {COMPARE_MIN_OCCUPATIONS} đến {COMPARE_MAX_OCCUPATIONS} nghề để so sánh điểm tổng hợp, kỹ năng khớp/thiếu, chỉ số thị trường và mức lương tham khảo.
      </p>
      <div className={styles.actions}>
        <Link to="/recommendations">Gợi ý nghề nghiệp</Link>
        <Link to="/profile/saved">Nghề đã lưu</Link>
      </div>
    </header>

    <section className={styles.panel} aria-label="Nghề đã chọn">
      <div className={styles.row}>
        <h2>Nghề đã chọn ({ids.length}/{COMPARE_MAX_OCCUPATIONS})</h2>
        <Button type="button" disabled={!isSelectionComplete || isComparing} onClick={reloadComparison}>
          So sánh chi tiết
        </Button>
      </div>
      {ids.length === 0 ? (
        <p className={styles.muted}>
          Chọn tối thiểu {COMPARE_MIN_OCCUPATIONS} nghề (tối đa {COMPARE_MAX_OCCUPATIONS} nghề) từ danh mục bên dưới để bắt đầu so sánh.
        </p>
      ) : !isSelectionComplete ? (
        <p className={styles.muted}>
          Đã chọn {ids.length} nghề. Cần thêm ít nhất {COMPARE_MIN_OCCUPATIONS - ids.length} nghề nữa (tối đa {COMPARE_MAX_OCCUPATIONS} nghề) để mở chức năng so sánh.
        </p>
      ) : isAtLimit ? (
        <p className={styles.muted}>
          Đã đạt giới hạn {COMPARE_MAX_OCCUPATIONS} nghề so sánh. Bỏ chọn một nghề nếu muốn đổi sang nghề khác.
        </p>
      ) : (
        <p className={styles.muted}>Đã chọn {ids.length} nghề. Kết quả so sánh được cập nhật tự động bên dưới.</p>
      )}
      {selectionError && <Alert type="error" message={selectionError} />}
      {ids.length > 0 && <ul className={styles.selection}>
        {ids.map(id => <li key={id}>
          <Link to={`/occupations/${id}`}>{names[id] ?? `Nghề #${id}`}</Link>
          <Button variant="outline" aria-label={`Bỏ chọn ${names[id] ?? `nghề ${id}`}`} onClick={() => updateSelection(ids.filter(value => value !== id))}>Bỏ chọn</Button>
        </li>)}
      </ul>}
    </section>

    {isSelectionComplete && <section className={styles.panel} aria-label="Kết quả so sánh nghề nghiệp">
      <h2>Kết quả so sánh</h2>
      {isComparing ? <LoadingSpinner text="Đang tải kết quả so sánh..." />
        : isNoSkillsError ? <>
          <Alert type="warning" message={noSkillsMessage ?? 'Bạn chưa khai báo kỹ năng nào trong hồ sơ cá nhân.'} />
          <p className={styles.muted}>
            Hệ thống cần ít nhất một kỹ năng trong hồ sơ để đối sánh với các nghề đã chọn. Hãy khai báo kỹ năng rồi quay lại đây.
          </p>
          <div className={styles.actions}>
            <Button type="button" onClick={() => navigate('/profile')}>Khai báo kỹ năng trong hồ sơ</Button>
            <Button type="button" variant="outline" onClick={reloadComparison}>Thử lại</Button>
          </div>
        </>
        : isNotFound ? <>
          <Alert type="error" message={notFoundMessage ?? 'Một hoặc các nghề đã chọn không tồn tại hoặc đã bị gỡ khỏi danh mục.'} />
          <p className={styles.muted}>
            Hãy bỏ chọn nghề không tồn tại trong mục "Nghề đã chọn" ở phía trên; kết quả so sánh sẽ tự tải lại khi danh sách còn {COMPARE_MIN_OCCUPATIONS}–{COMPARE_MAX_OCCUPATIONS} nghề hợp lệ.
          </p>
        </>
        : isInvalidParameter ? <>
          <Alert type="error" message={invalidParameterMessage ?? 'Danh sách nghề so sánh không hợp lệ.'} />
          <p className={styles.muted}>
            Danh sách phải gồm {COMPARE_MIN_OCCUPATIONS} đến {COMPARE_MAX_OCCUPATIONS} nghề không trùng nhau. Hãy điều chỉnh lại lựa chọn ở mục "Nghề đã chọn".
          </p>
        </>
        : compareError ? <>
          <Alert type="error" message={compareError} />
          <div className={styles.actions}>
            <Button type="button" variant="outline" onClick={reloadComparison}>Thử lại</Button>
          </div>
        </>
        : comparison ? <ComparisonTable items={comparison} />
        : null}
    </section>}

    <section className={styles.panel}>
      <form className={styles.search} onSubmit={submitSearch}>
        <label htmlFor="compare-query">Tìm nghề nghiệp<input id="compare-query" value={query} onChange={event => setQuery(event.target.value)} placeholder="Nhập tên nghề..." /></label>
        <Button type="submit">Tìm kiếm</Button>
      </form>
      {isAtLimit && <p className={styles.muted}>
        Đã đạt giới hạn {COMPARE_MAX_OCCUPATIONS} nghề so sánh. Bỏ chọn một nghề trong mục "Nghề đã chọn" để chọn nghề khác.
      </p>}
    </section>

    {isLoading ? <LoadingSpinner text="Đang tải danh mục nghề..." /> : error ?
      <section className={styles.panel}><Alert type="error" message={error} /><Button onClick={() => setRevision(value => value + 1)}>Thử lại</Button></section> :
      items.length === 0 ? <section className={styles.panel}><p>Không tìm thấy nghề phù hợp với từ khóa.</p></section> :
      <div className={styles.list}>{items.map(item => {
        const isSelected = ids.includes(item.id);
        const isLocked = !isSelected && isAtLimit;
        return <article className={styles.panel} key={item.id}>
          <p className={styles.muted}>{item.groupName}</p><h2>{item.title}</h2>
          <div className={styles.actions}>
            <Button
              variant="outline"
              aria-pressed={isSelected}
              disabled={isLocked}
              title={isLocked ? `Đã đạt giới hạn ${COMPARE_MAX_OCCUPATIONS} nghề so sánh` : undefined}
              onClick={() => toggleSelection(item)}
            >{isSelected ? 'Bỏ chọn nghề' : 'Chọn nghề'}</Button>
            <Link to={`/recommendations/${item.id}/skill-gap`}>Xem Skill Gap</Link>
          </div>
        </article>;
      })}</div>}
    {!isLoading && !error && totalPages > 1 && <nav className={styles.pagination} aria-label="Phân trang chọn nghề">
      <Button variant="outline" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Trang trước</Button>
      <span>Trang {page + 1} / {totalPages}</span>
      <Button variant="outline" disabled={page + 1 >= totalPages} onClick={() => setPage(value => value + 1)}>Trang sau</Button>
    </nav>}
  </div>;
}
