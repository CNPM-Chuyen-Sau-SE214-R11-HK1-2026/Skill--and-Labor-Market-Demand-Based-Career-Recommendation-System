import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  ADMIN_HOME_PATH,
  CANDIDATE_HOME_PATH,
  ROLE_ADMIN,
  ROLE_CANDIDATE,
} from '../../routes/roleRouting';
import { getOccupationGroups, getOccupations } from '../../features/occupations/services/occupationService';
import type { OccupationGroupOption, OccupationSummary } from '../../features/occupations/types/occupation.types';
import { SaveOccupationButton } from '../../features/profile/components/SaveOccupationButton';
import { ComparisonChoice } from '../../features/recommendations/components/ComparisonSelection';
import { useCandidateProfile } from '../../features/profile/hooks/useCandidateProfile';
import { useCandidateSkills } from '../../features/profile/hooks/useCandidateSkills';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { formatPercent, formatScore, formatVndRange } from '../../utils/formatters';
import { formatWorkModeLabel, getProficiencyLabel } from '../../utils/labels';
import {
  filterWheelRows,
  getSafeWheelIndex,
  getWheelDisplayIndices,
  INITIAL_TAXONOMY_WHEEL_STATE,
  resolveTaxonomyWheelTargetPath,
  selectTaxonomyWheelIndex,
  stepTaxonomyWheel,
  switchTaxonomyWheelMode,
  updateTaxonomyWheelInput,
  type TaxonomyWheelState,
  type WheelRow,
} from './taxonomyWheel';
import styles from './HomePage.module.css';

function CandidateProfilePreview({ fullName }: { fullName: string }) {
  const profileState = useCandidateProfile();
  const skillState = useCandidateSkills();
  return <ProfilePreview fullName={fullName} profileState={profileState} skillState={skillState} />;
}

function ProfilePreview({ fullName, profileState, skillState, isAdmin = false }: {
  fullName?: string;
  profileState?: ReturnType<typeof useCandidateProfile>;
  skillState?: ReturnType<typeof useCandidateSkills>;
  isAdmin?: boolean;
}) {
  const isCandidate = !!profileState;
  const profile = profileState?.profile;
  const skills = skillState?.skills ?? [];
  const profileReady = profileState && !profileState.isLoading && !profileState.error;
  const skillsReady = skillState && !skillState.isLoading && !skillState.error;
  const profileSummary = !profileReady ? null : profileState.isNewProfile
    ? 'Bạn chưa tạo hồ sơ cá nhân.'
    : `${profile?.headline || 'Chưa cập nhật tiêu đề'} · ${formatScore(profile?.yearsOfExperience ?? 0)} năm kinh nghiệm`;
  return (
    <article className={styles.cvCard} aria-label="Tóm tắt không gian hồ sơ ứng viên">
      <div className={styles.cvHead}>
        <div>
          <span className={styles.eyebrow}>
            {isCandidate ? 'HỒ SƠ CỦA BẠN · /PROFILE' : 'MẪU HỒ SƠ ỨNG VIÊN'}
          </span>
          <h3>{fullName ?? 'Nguyễn Minh Anh'}</h3>
          <p className={styles.cvMeta}>
            {isCandidate ? profileSummary : 'Junior Software Engineer · 1 năm kinh nghiệm'}
          </p>
        </div>
        {(!skillState || skillsReady) && (
          <span className={`${styles.badge} ${styles.badgeSuccess}`}>
            {isCandidate && skills.length === 0 ? 'Cần thêm kỹ năng' : 'Sẵn sàng gợi ý'}
          </span>
        )}
      </div>

      <hr className={styles.cvDivider} />

      {profileState?.isLoading && <p role="status">Đang tải hồ sơ…</p>}
      {profileState?.error && !profileState.isLoading && (
        <div role="alert">
          <p>{profileState.error}</p>
          <button type="button" onClick={profileState.reload}>Thử tải lại hồ sơ</button>
        </div>
      )}
      {(!profileState || profileReady) && (
        <dl className={styles.cvGrid}>
          <div>
            <dt>Khu vực ưu tiên</dt>
            <dd>{isCandidate ? profile?.preferredLocation || 'Chưa cập nhật' : 'TP. Hồ Chí Minh'}</dd>
          </div>
          <div>
            <dt>Hình thức làm việc</dt>
            <dd>{isCandidate ? formatWorkModeLabel(profile?.workMode) : 'Linh hoạt (Hybrid)'}</dd>
          </div>
          <div>
            <dt>Mức lương kỳ vọng</dt>
            <dd>
              {isCandidate
                ? formatVndRange(profile?.expectedSalaryMin ?? null, profile?.expectedSalaryMax ?? null, 'VND', 'Chưa có mức lương')
                : '15–25 triệu ₫'}
            </dd>
          </div>
          <div>
            <dt>Ngành mục tiêu</dt>
            <dd>{isCandidate ? profile?.targetIndustry || 'Chưa cập nhật' : 'Công nghệ thông tin'}</dd>
          </div>
        </dl>
      )}

      <div>
        <p className={styles.cvSkillsTitle}>
          Kỹ năng đã khai báo{!skillState || skillsReady ? ' (' + (isCandidate ? skills.length : 4) + ')' : ''}
        </p>
        {skillState?.isLoading && <p role="status">Đang tải kỹ năng…</p>}
        {skillState?.error && !skillState.isLoading && (
          <div role="alert">
            <p>{skillState.error}</p>
            <button type="button" onClick={skillState.reload}>Thử tải lại kỹ năng</button>
          </div>
        )}
        {(!skillState || skillsReady) && (
          <div className={styles.cvChips}>
            {isCandidate ? (
              skills.length > 0 ? (
                skills.slice(0, 6).map((s) => (
                  <span key={s.skillId} className={styles.cvChip}>
                    {s.skillName} · {getProficiencyLabel(s.proficiencyLevel)}
                  </span>
                ))
              ) : (
                <span className={styles.cvMeta}>Bạn chưa khai báo kỹ năng nào. Hãy thêm kỹ năng để nhận gợi ý Top 10.</span>
              )
            ) : (
              <>
                <span className={styles.cvChip}>Java · Trung cấp</span>
                <span className={styles.cvChip}>Spring Boot · Trung cấp</span>
                <span className={styles.cvChip}>PostgreSQL · Cơ bản</span>
                <span className={styles.cvChip}>React · Trung cấp</span>
              </>
            )}
          </div>
        )}
      </div>

      <div className={styles.cvFoot}>
        {isCandidate ? (
          <Link to="/recommendations">Xem gợi ý phù hợp →</Link>
        ) : isAdmin ? (
          <Link to={ADMIN_HOME_PATH}>Vào trang quản trị →</Link>
        ) : (
          <Link to="/login">Đăng nhập để trải nghiệm →</Link>
        )}
      </div>
    </article>
  );
}

export const HomePage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const isCandidate = isAuthenticated && user?.role === ROLE_CANDIDATE;
  const isAdmin = isAuthenticated && user?.role === ROLE_ADMIN;
  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState('');

  const [groups, setGroups] = useState<OccupationGroupOption[]>([]);
  const [occupations, setOccupations] = useState<OccupationSummary[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [wheelState, setWheelState] = useState<TaxonomyWheelState>(INITIAL_TAXONOMY_WHEEL_STATE);
  const { mode: wheelMode, activeIndex: wheelIndex, inputValue: roleLookup, filterQuery } = wheelState;

  useEffect(() => {
    const controller = new AbortController();
    setIsLoadingCatalog(true);
    setCatalogError(null);

    Promise.all([
      getOccupationGroups(controller.signal),
      getOccupations({ page: 0, size: 12, sort: 'title,asc' }, controller.signal),
    ])
      .then(([groupList, occPage]) => {
        if (controller.signal.aborted) return;
        setGroups(groupList);
        setOccupations(occPage.content);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCatalogError('Không thể tải danh mục nghề nghiệp từ máy chủ.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingCatalog(false);
      });

    return () => controller.abort();
  }, []);

  const featuredOccupations = useMemo(() => occupations.slice(0, 4), [occupations]);

  const allWheelRows = useMemo<WheelRow[]>(() => {
    if (wheelMode === 'groups') {
      return groups.map((g) => ({ id: g.id, label: g.name, sub: 'Nhóm nghề nghiệp' }));
    }
    return occupations.map((o) => ({
      id: o.id,
      label: o.title,
      sub: o.groupName ?? o.code,
    }));
  }, [wheelMode, groups, occupations]);

  const wheelRows = useMemo(
    () => filterWheelRows(allWheelRows, filterQuery),
    [allWheelRows, filterQuery]
  );

  const safeWheelIndex = getSafeWheelIndex(wheelIndex, wheelRows.length);
  const activeWheelRow = wheelRows[safeWheelIndex];
  const wheelDisplayIndices = useMemo(
    () => getWheelDisplayIndices(safeWheelIndex, wheelRows.length),
    [safeWheelIndex, wheelRows.length]
  );

  const turnWheel = (delta: number) => {
    setWheelState((prev) => stepTaxonomyWheel(prev, allWheelRows, delta));
  };

  const handleHeroSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (selectedGroupId) params.set('groupId', selectedGroupId);
    const qs = params.toString();
    navigate(`/occupations${qs ? `?${qs}` : ''}`);
  };

  const handleWheelGo = () => {
    if (!activeWheelRow) return;
    navigate(resolveTaxonomyWheelTargetPath(wheelMode, activeWheelRow));
  };

  const handleLookupChange = (value: string) => {
    setWheelState((prev) => updateTaxonomyWheelInput(prev, allWheelRows, value));
  };

  return (
    <div className={styles.page}>
      {/* Hero */}
      <section className={styles.hero}>
        <div className={`${styles.wrap} ${styles.heroGrid}`}>
          <div>
            <span className={styles.eyebrow}>HIỂU NĂNG LỰC · CHỌN HƯỚNG ĐI</span>
            <h1 className={styles.heroTitle}>
              Nghề phù hợp bắt đầu từ <em className={styles.heroAccent}>điều bạn làm tốt.</em>
            </h1>
            <p className={styles.lead}>
              Đối chiếu kỹ năng cá nhân với yêu cầu nghề chuẩn hóa và chỉ số thị trường lao động (LMI) để biết bạn phù hợp ở đâu và cần phát triển kỹ năng gì.
            </p>

            <form className={styles.searchBox} onSubmit={handleHeroSearch} role="search" aria-label="Tìm kiếm nghề nghiệp">
              <div className={styles.searchField}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" />
                </svg>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Từ khóa nghề nghiệp"
                  placeholder="Tìm theo tên hoặc mã nghề (vd: Backend, Data)..."
                />
              </div>
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                aria-label="Lọc theo nhóm nghề"
              >
                <option value="">Tất cả nhóm nghề</option>
                {groups.map((g) => (
                  <option key={g.id} value={String(g.id)}>
                    {g.name}
                  </option>
                ))}
              </select>
              <button type="submit" className={styles.searchSubmit}>
                Khám phá nghề →
              </button>
            </form>

            <div className={styles.heroChips}>
              <span>Gợi ý nhanh:</span>
              {['Backend', 'Frontend', 'Data', 'DevOps'].map((term) => (
                <button
                  key={term}
                  type="button"
                  className={styles.heroChip}
                  onClick={() => navigate(`/occupations?q=${encodeURIComponent(term)}`)}
                >
                  {term}
                </button>
              ))}
            </div>

            <div className={styles.heroActions}>
              {isAdmin ? (
                <Link to={ADMIN_HOME_PATH} className={styles.primaryLink}>
                  Vào trang quản trị →
                </Link>
              ) : isCandidate ? (
                <Link to={CANDIDATE_HOME_PATH} className={styles.primaryLink}>
                  Vào bảng điều khiển ({user?.fullName}) →
                </Link>
              ) : (
                <>
                  <Link to="/register" className={styles.primaryLink}>
                    Xây dựng hồ sơ
                  </Link>
                  <Link to="/login" className={styles.outlineLink}>
                    Đăng nhập
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className={styles.stage} aria-label="Minh họa các tính năng chính của CareerRec">
            <div className={styles.orb} aria-hidden="true" />
            <div className={`${styles.floatCard} ${styles.floatOne}`}>
              <span className={`${styles.badge} ${styles.badgePrimary}`}>GỢI Ý TOP 10</span>
              <strong>Xếp hạng theo độ phù hợp</strong>
              <small>Kết hợp kỹ năng, LMI &amp; nguyện vọng</small>
              <div className={styles.miniBar}>
                <span style={{ width: '82%' }} />
              </div>
            </div>
            <div className={`${styles.floatCard} ${styles.floatTwo}`}>
              <span className={`${styles.badge} ${styles.badgeSuccess}`}>CHỈ SỐ LMI</span>
              <strong>Dữ liệu thị trường thực tế</strong>
              <small>Điểm nhu cầu, tăng trưởng &amp; mức lương</small>
            </div>
            <div className={`${styles.floatCard} ${styles.floatThree}`}>
              <span className={`${styles.badge} ${styles.badgeWarning}`}>SKILL GAP</span>
              <strong>Chẩn đoán khoảng cách kỹ năng</strong>
              <small>Phân tách kỹ năng cốt lõi &amp; bổ trợ</small>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Occupations */}
      <section className={styles.section}>
        <div className={styles.wrap}>
          <div className={styles.sectionHead}>
            <div>
              <span className={styles.eyebrow}>DANH MỤC NGHỀ &amp; CHỈ SỐ LMI</span>
              <h2>Nghề nghiệp nổi bật trong danh mục</h2>
              <p>Dữ liệu trực tiếp từ hệ thống. Bạn có thể xem chi tiết kỹ năng, lưu nghề quan tâm hoặc chọn 2–4 nghề để so sánh.</p>
            </div>
            <Link to="/occupations" className={styles.outlineLink}>
              Xem toàn bộ danh mục →
            </Link>
          </div>

          {isLoadingCatalog ? (
            <LoadingSpinner text="Đang tải danh mục nghề nghiệp..." />
          ) : catalogError ? (
            <p className={styles.lead}>{catalogError}</p>
          ) : (
            <div className={styles.occGrid}>
              {featuredOccupations.map((occ) => (
                <article key={occ.id} className={styles.occTile}>
                  <div className={styles.occHead}>
                    <div className={styles.occTitleWrap}>
                      {occ.groupName && <div className={styles.occCode}>{occ.groupName}</div>}
                      <h3>{occ.title}</h3>
                    </div>
                    {isCandidate && (
                      <SaveOccupationButton
                        occupationId={occ.id}
                        occupationTitle={occ.title}
                        variant="icon"
                      />
                    )}
                  </div>
                  <div className={styles.occTags}>
                    <span className={`${styles.tag} ${styles.tagBlue}`}>
                      {occ.demandScore !== null ? `Nhu cầu ${formatScore(occ.demandScore)}/100` : 'Chưa có điểm nhu cầu'}
                    </span>
                    {occ.growthRatePct !== null && (
                      <span className={`${styles.tag} ${styles.tagGreen}`}>
                        {formatPercent(occ.growthRatePct)}
                      </span>
                    )}
                    <span className={styles.tag}>
                      {formatVndRange(occ.averageSalaryMin, occ.averageSalaryMax, 'VND', 'Chưa có mức lương')}
                    </span>
                  </div>
                  <div className={styles.occFoot}>
                    {isCandidate ? (
                      <ComparisonChoice id={occ.id} title={occ.title} />
                    ) : !isAuthenticated ? (
                      <Link to="/login" state={{ from: location }} className={styles.softLink}>
                        Đăng nhập để lưu / so sánh
                      </Link>
                    ) : (
                      <span />
                    )}
                    <div className={styles.occLinks}>
                      {isCandidate && <Link to={`/recommendations/${occ.id}/skill-gap`}>Xem Skill Gap</Link>}
                      <Link to={`/occupations/${occ.id}`}>Chi tiết →</Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Interactive Taxonomy Wheel */}
      {allWheelRows.length > 0 && (
        <section className={`${styles.section} ${styles.sectionAlt}`}>
          <div className={`${styles.wrap} ${styles.taxonomyGrid}`}>
            <div>
              <span className={styles.eyebrow}>KHÁM PHÁ THEO TAXONOMY</span>
              <h2 className={styles.taxonomyTitle}>
                Chọn một hướng đi.
                <br />
                Tra cứu kỹ năng chuẩn hóa.
              </h2>
              <p className={styles.lead}>
                Dùng phím mũi tên lên/xuống hoặc nhập nhanh tên nghề để lọc và xem trực tiếp trên danh mục thật.
              </p>

              <div className={styles.modeBar} role="tablist" aria-label="Chế độ duyệt danh mục">
                <button
                  type="button"
                  role="tab"
                  aria-selected={wheelMode === 'groups'}
                  onClick={() => setWheelState(switchTaxonomyWheelMode('groups'))}
                >
                  Nhóm nghề nghiệp
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={wheelMode === 'occupations'}
                  onClick={() => setWheelState(switchTaxonomyWheelMode('occupations'))}
                >
                  Nghề nghiệp cụ thể
                </button>
              </div>

              <div className={styles.wheelControlRow}>
                <input
                  className={styles.roleInput}
                  type="text"
                  value={roleLookup}
                  onChange={(e) => handleLookupChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      turnWheel(-1);
                    } else if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      turnWheel(1);
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      handleWheelGo();
                    }
                  }}
                  placeholder={
                    wheelMode === 'groups'
                      ? 'Tìm nhanh nhóm nghề...'
                      : 'Tìm nhanh nghề nghiệp...'
                  }
                  aria-label="Tìm nhanh nghề nghiệp"
                />
                <div className={styles.wheelNavGroup} role="group" aria-label="Chuyển mục danh mục">
                  <button
                    type="button"
                    className={styles.wheelNavBtn}
                    onClick={() => turnWheel(-1)}
                    disabled={wheelRows.length === 0}
                    aria-label="Mục phía trên"
                    title="Mục phía trên"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 19V5M5 12l7-7 7 7" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={styles.wheelNavBtn}
                    onClick={() => turnWheel(1)}
                    disabled={wheelRows.length === 0}
                    aria-label="Mục phía dưới"
                    title="Mục phía dưới"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 5v14M19 12l-7 7-7-7" />
                    </svg>
                  </button>
                </div>
                <button
                  type="button"
                  className={styles.wheelGoBtn}
                  onClick={handleWheelGo}
                  disabled={!activeWheelRow}
                  aria-label={
                    activeWheelRow
                      ? `Xem ${activeWheelRow.label}`
                      : 'Không có mục nào để xem'
                  }
                  title={
                    activeWheelRow
                      ? `Xem ${activeWheelRow.label}`
                      : 'Không tìm thấy mục phù hợp'
                  }
                >
                  Xem
                </button>
              </div>

              <p className={styles.roleCount}>
                {wheelRows.length === 0
                  ? 'Không tìm thấy mục phù hợp với từ khóa vừa nhập.'
                  : wheelMode === 'groups'
                    ? `${safeWheelIndex + 1} / ${wheelRows.length} nhóm nghề · ${occupations.length}+ nghề nổi bật`
                    : `${safeWheelIndex + 1} / ${wheelRows.length} · ${activeWheelRow?.sub ?? ''}`}
              </p>
            </div>

            <div
              className={styles.wheel}
              tabIndex={0}
              role="listbox"
              aria-label="Bánh xe chọn nhóm nghề nghiệp bằng phím mũi tên"
              onKeyDown={(e) => {
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  turnWheel(e.key === 'ArrowDown' ? 1 : -1);
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  handleWheelGo();
                }
              }}
            >
              {wheelDisplayIndices.length === 0 ? (
                <p className={styles.wheelEmpty}>Không tìm thấy mục phù hợp</p>
              ) : (
                wheelDisplayIndices.map(({ index: idx, isSelected }) => {
                  const row = wheelRows[idx];
                  if (!row) return null;
                  return (
                    <button
                      key={`${wheelMode}-${row.id}-${isSelected ? 'sel' : idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`${styles.wheelItem} ${isSelected ? styles.wheelSelected : styles.wheelAdjacent}`}
                      onClick={() =>
                        setWheelState((prev) => selectTaxonomyWheelIndex(prev, allWheelRows, idx))
                      }
                    >
                      {row.label}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </section>
      )}

      {/* Dark-Navy Profile / CV Space Banner */}
      <section className={styles.section}>
        <div className={styles.wrap}>
          <div className={styles.featureBanner}>
            <div>
              <span className={styles.featureEyebrow}>KHÔNG GIAN HỒ SƠ &amp; KỸ NĂNG</span>
              <h2>
                Hồ sơ rõ nét.
                <br />
                Cơ hội rõ ràng.
              </h2>
              <p className={styles.featureLead}>
                Chuẩn hóa kỹ năng cá nhân theo từ điển ESCO/O*NET, thiết lập mức lương kỳ vọng, khu vực và hình thức làm việc để làm nền tảng sinh gợi ý Top 10 và chẩn đoán Skill Gap chính xác.
              </p>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                {isAdmin ? (
                  <Link to={ADMIN_HOME_PATH} className={styles.primaryLink}>
                    Vào trang quản trị →
                  </Link>
                ) : isCandidate ? (
                  <>
                    <Link to="/profile" className={styles.primaryLink}>
                      Mở hồ sơ &amp; kỹ năng →
                    </Link>
                    <Link to="/profile/skills" className={styles.softLink}>
                      Cập nhật kỹ năng
                    </Link>
                  </>
                ) : (
                  <Link to="/register" className={styles.primaryLink}>
                    Tạo hồ sơ ngay →
                  </Link>
                )}
              </div>
            </div>

            {isCandidate && user ? (
              <CandidateProfilePreview key={user.id} fullName={user.fullName} />
            ) : (
              <ProfilePreview isAdmin={isAdmin} />
            )}
          </div>
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section className={`${styles.section} ${styles.sectionAlt}`}>
        <div className={styles.wrap}>
          <div className={styles.sectionHead}>
            <div>
              <span className={styles.eyebrow}>LUỒNG SỬ DỤNG THỰC TẾ</span>
              <h2>Ba bước định hướng nghề nghiệp dựa trên dữ liệu</h2>
            </div>
            {!isAuthenticated && (
              <Link to="/register" className={styles.primaryLink}>
                Bắt đầu miễn phí
              </Link>
            )}
          </div>

          <div className={styles.stepsGrid}>
            <article className={styles.stepCard}>
              <span className={styles.eyebrow}>01 / HỒ SƠ &amp; KỸ NĂNG</span>
              <h3>Khai báo kỹ năng chuẩn hóa</h3>
              <p>
                Tìm kiếm kỹ năng từ danh mục ESCO/O*NET, chọn cấp độ thành thạo và cập nhật nguyện vọng lương, khu vực, hình thức làm việc.
              </p>
            </article>
            <article className={styles.stepCard}>
              <span className={styles.eyebrow}>02 / TOP 10 &amp; SKILL GAP</span>
              <h3>Nhận gợi ý &amp; chẩn đoán thiếu hụt</h3>
              <p>
                Hệ thống xếp hạng Top 10 nghề phù hợp nhất và phân tách rõ kỹ năng đã có, kỹ năng cốt lõi còn thiếu và kỹ năng bổ trợ.
              </p>
            </article>
            <article className={styles.stepCard}>
              <span className={styles.eyebrow}>03 / SO SÁNH &amp; LỊCH SỬ</span>
              <h3>So sánh 2–4 nghề &amp; theo dõi tiến độ</h3>
              <p>
                Đặt cạnh nhau 2–4 nghề theo điểm tổng hợp, chỉ số LMI, mức lương tham khảo (VND), lưu nghề quan tâm và xem lại lịch sử gợi ý.
              </p>
            </article>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
