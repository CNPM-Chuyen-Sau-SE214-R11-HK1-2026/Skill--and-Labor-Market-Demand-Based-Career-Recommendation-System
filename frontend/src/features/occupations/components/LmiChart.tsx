import { useEffect, useId, useState } from 'react';
import { Card } from '../../../components/common/Card';
import { SingleSelectCombobox } from '../../profile/components/ProfileCombobox';
import { getOccupationLmiHistory } from '../services/occupationService';
import type { OccupationMarketPoint } from '../types/occupation.types';
import { marketEvidenceLabel } from '../../../types/marketEvidence';
import { getApiErrorMessage } from '../utils/apiError';
import { formatDateVi, formatMetric, formatPercent } from '../../../utils/formatters';
import { formatRegionLabel } from '../../../utils/labels';
import styles from './LmiChart.module.css';

type Metric = 'demandScore' | 'openJobPostingsCount';
type Trend = 'up' | 'down' | 'flat';
const DEFAULT_REGION_CODE = 'NATIONAL';
const TITLE = 'Xu hướng thị trường lao động';
const labels: Record<Metric, string> = {
  demandScore: 'Điểm nhu cầu',
  openJobPostingsCount: 'Số tin tuyển dụng',
};
const formatValue = (value: number | null | undefined) => formatMetric(value, 'Chưa cập nhật');

function trendOf(value: number | null | undefined): Trend {
  if (value == null || !Number.isFinite(value) || value === 0) return 'flat';
  return value > 0 ? 'up' : 'down';
}

function delta(points: OccupationMarketPoint[], index: number, metric: Metric): number | null {
  const current = points[index]?.[metric];
  const previous = points[index - 1]?.[metric];
  return current == null || previous == null ? null : current - previous;
}

function formatDelta(value: number | null): string {
  if (value == null) return '—';
  if (value === 0) return '0';
  return `${value > 0 ? '+' : '−'}${formatMetric(Math.abs(value), '—')}`;
}

function TrendMark({ trend }: { trend: Trend }) {
  if (trend === 'flat') return null;
  return (
    <svg className={styles.trendIcon} viewBox="0 0 16 16" aria-hidden="true">
      <path d={trend === 'up' ? 'M8 3 13 10H3z' : 'M8 13 3 6h10z'} />
    </svg>
  );
}

function Kpi({ label, value, hint, trend = 'flat', tone }: {
  label: string;
  value: string;
  hint?: string;
  trend?: Trend;
  tone?: 'accent';
}) {
  return (
    <div className={`${styles.kpi} ${tone === 'accent' ? styles.kpiAccent : ''}`} data-trend={trend}>
      <dt>{label}</dt>
      <dd>
        <strong><TrendMark trend={trend} />{value}</strong>
        {hint && <span>{hint}</span>}
      </dd>
    </div>
  );
}

function MarketBars({ points, metric, maximum }: {
  points: OccupationMarketPoint[];
  metric: Metric;
  maximum: number;
}) {
  return (
    <figure className={styles.figure}>
      <figcaption>
        <span>{labels[metric]}</span>
        <small>{metric === 'demandScore' ? 'Thang 0–100' : `Cao nhất ${formatMetric(maximum, '0')} tin`}</small>
      </figcaption>
      <ul className={styles.bars} tabIndex={0} aria-label={labels[metric]}>
        {points.map((point, index) => {
          const value = point[metric];
          const height = Math.min(100, Math.max(0, ((value ?? 0) / maximum) * 100));
          const latest = index === points.length - 1;
          const change = delta(points, index, metric);
          return (
            <li key={point.snapshotDate} className={latest ? styles.latestBar : undefined}>
              <strong>{formatValue(value)}</strong>
              <span className={styles.barTrack} aria-hidden="true">
                {value !== null && <span className={styles[metric]} style={{ height: `${height}%` }} />}
              </span>
              <time dateTime={point.snapshotDate}>{formatDateVi(point.snapshotDate)}</time>
              {index > 0 && (
                <small className={styles.delta} data-trend={trendOf(change)}>{formatDelta(change)}</small>
              )}
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

function ViewIcon({ view }: { view: 'chart' | 'table' }) {
  return view === 'chart' ? (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M3 15h18M9 4v16" /></svg>
  );
}

function Series({ history }: { history: OccupationMarketPoint[] }) {
  const regionId = useId();
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const [selectedRegion, setSelectedRegion] = useState('');
  const regions = [...new Set(history.map(point => point.region))].sort();
  const region = selectedRegion || (regions.includes(DEFAULT_REGION_CODE) ? DEFAULT_REGION_CODE : regions[0]);
  const points = history.filter(point => point.region === region)
    .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));
  const metrics = (Object.keys(labels) as Metric[]).filter(
    metric => points.some(point => point[metric] !== null)
  );
  const maxOpenings = history.reduce((max, point) => Math.max(max, point.openJobPostingsCount ?? 0), 1);
  const lastIndex = points.length - 1;
  const latest = points[lastIndex];
  const demandChange = delta(points, lastIndex, 'demandScore');
  const openingsChange = delta(points, lastIndex, 'openJobPostingsCount');
  const hasMissingValues = points.some(point =>
    point.demandScore === null || point.openJobPostingsCount === null || point.growthRatePct === null
  );

  return (
    <>
      <div className={styles.heading}>
        <h2>{TITLE}</h2>
        <div className={styles.toolbar}>
        <div className={styles.region}>
          <SingleSelectCombobox
            id={regionId}
            label="Khu vực"
            options={regions.map(name => ({ value: name, label: formatRegionLabel(name) }))}
            value={region}
            searchable={false}
            clearable={false}
            listboxLabel="Chọn khu vực thị trường"
            onChange={value => value && setSelectedRegion(value)}
          />
        </div>
        <div className={styles.viewSwitch} role="group" aria-label="Cách hiển thị dữ liệu">
          {(['chart', 'table'] as const).map(option => (
            <button key={option} type="button" aria-pressed={view === option} onClick={() => setView(option)}>
              <ViewIcon view={option} />{option === 'chart' ? 'Biểu đồ' : 'Bảng số liệu'}
            </button>
          ))}
        </div>
        </div>
      </div>

      {latest && (
        <dl className={styles.kpis} aria-label={`Chỉ số kỳ mới nhất — ${formatRegionLabel(region)}`}>
          <Kpi label="Điểm nhu cầu" value={formatValue(latest.demandScore)} tone="accent"
            trend={trendOf(demandChange)}
            hint={demandChange == null ? '/100' : `${formatDelta(demandChange)} so với kỳ trước`} />
          <Kpi label="Tin tuyển dụng" value={formatValue(latest.openJobPostingsCount)}
            trend={trendOf(openingsChange)}
            hint={openingsChange == null ? undefined : `${formatDelta(openingsChange)} tin so với kỳ trước`} />
          <Kpi label="Tăng trưởng" value={latest.growthRatePct == null ? '—' : formatPercent(latest.growthRatePct)}
            trend={trendOf(latest.growthRatePct)} hint="Theo kỳ thống kê" />
          <Kpi label="Chỉ số cạnh tranh" value={formatValue(latest.competitiveIndex)}
            hint="Càng cao càng nhiều người cạnh tranh" />
        </dl>
      )}

      {view === 'chart' ? (
        metrics.length ? (
          <div className={styles.charts}>
            {metrics.map(metric => (
              <MarketBars key={metric} points={points} metric={metric}
                maximum={metric === 'demandScore' ? 100 : maxOpenings} />
            ))}
          </div>
        ) : <p className={styles.note}>Khu vực này chưa có điểm nhu cầu hoặc số lượng tuyển dụng.</p>
      ) : (
        <div className={styles.tableArea}>
          <table aria-label={`Số liệu thị trường — ${formatRegionLabel(region)}`}>
            <thead><tr>
              <th scope="col">Ngày thống kê</th>
              <th scope="col">Điểm nhu cầu</th>
              <th scope="col">Thay đổi</th>
              <th scope="col">Tin tuyển dụng</th>
              <th scope="col">Tăng trưởng</th>
              <th scope="col">Cạnh tranh</th>
            </tr></thead>
            <tbody>{points.map((point, index) => {
              const change = delta(points, index, 'demandScore');
              return (
                <tr key={point.snapshotDate} className={index === lastIndex ? styles.latestRow : undefined}>
                  <th scope="row">
                    <time dateTime={point.snapshotDate}>{formatDateVi(point.snapshotDate)}</time>
                    {index === lastIndex && <span className={styles.latestTag}>Mới nhất</span>}
                  </th>
                  <td className={styles.strong}>{formatValue(point.demandScore)}</td>
                  <td data-trend={trendOf(change)}>{index === 0 ? '—' : formatDelta(change)}</td>
                  <td>{formatValue(point.openJobPostingsCount)}</td>
                  <td data-trend={trendOf(point.growthRatePct)}>
                    {point.growthRatePct === null ? '—' : formatPercent(point.growthRatePct)}
                  </td>
                  <td>{formatValue(point.competitiveIndex)}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}

      {latest && (
        <p className={styles.source}>
          {latest.marketEvidence
            ? <>Nguồn: {marketEvidenceLabel(latest.marketEvidence)}</>
            : <>Kỳ mới nhất {formatDateVi(latest.snapshotDate)}</>}
          {latest.marketEvidence && <> · Kỳ thống kê {formatDateVi(latest.snapshotDate)}</>}
          {hasMissingValues && <> · Dấu — là giá trị chưa cập nhật</>}
        </p>
      )}
    </>
  );
}

type HistoryState = { points: OccupationMarketPoint[] } | { error: string };

export function LmiChart({ occupationId }: { occupationId: number }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<HistoryState>();

  useEffect(() => {
    const controller = new AbortController();
    setState(undefined);
    getOccupationLmiHistory(occupationId, controller.signal).then(
      points => { if (!controller.signal.aborted) setState({ points }); },
      err => { if (!controller.signal.aborted) setState({ error: getApiErrorMessage(err) }); },
    );
    return () => controller.abort();
  }, [occupationId, attempt]);

  return (
    <Card as="section" className={styles.card}>
      {!(state && 'points' in state && state.points.length) && <div className={styles.heading}><h2>{TITLE}</h2></div>}
      {!state ? <p className={styles.note} role="status">Đang tải lịch sử nhu cầu thị trường…</p>
        : 'error' in state ? (
          <div className={styles.note}>
            <p role="alert">Không thể tải lịch sử thị trường. {state.error}</p>
            <button type="button" className={styles.retry} onClick={() => setAttempt(n => n + 1)}>Thử lại</button>
          </div>
        ) : state.points.length ? <Series history={state.points} />
          : <p className={styles.note}>Chưa có lịch sử nhu cầu thị trường cho nghề này.</p>}
    </Card>
  );
}
