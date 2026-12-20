import { useEffect, useId, useState } from 'react';
import { Card } from '../../../components/common/Card';
import { getOccupationLmiHistory } from '../services/occupationService';
import type { OccupationMarketPoint } from '../types/occupation.types';
import { marketEvidenceLabel } from '../../../types/marketEvidence';
import { getApiErrorMessage } from '../utils/apiError';
import { formatMetric, formatPercent } from '../../../utils/formatters';
import { formatRegionLabel } from '../../../utils/labels';
import styles from './LmiChart.module.css';

type Metric = 'demandScore' | 'openJobPostingsCount';
const DEFAULT_REGION_CODE = 'NATIONAL';
const labels: Record<Metric, string> = {
  demandScore: 'Điểm nhu cầu (0–100)',
  openJobPostingsCount: 'Số lượng tuyển dụng',
};
const formatValue = (value: number | null) => formatMetric(value, '—');

function MarketBars({ points, metric, maximum }: {
  points: OccupationMarketPoint[];
  metric: Metric;
  maximum: number;
}) {
  return (
    <figure className={styles.figure}>
      <figcaption>{labels[metric]}
        {metric === 'openJobPostingsCount' && <small> (0–{formatMetric(maximum, '0')})</small>}
      </figcaption>
      <ul className={styles.bars} tabIndex={0} aria-label={labels[metric]}>
        {points.map(point => {
          const value = point[metric];
          const height = Math.min(100, Math.max(0, ((value ?? 0) / maximum) * 100));

          return (
            <li key={point.snapshotDate}>
              <strong>{formatValue(value)}</strong>
              <svg viewBox="0 0 24 100" preserveAspectRatio="none" aria-hidden="true">
                <rect width="24" height="100" className={styles.track} />
                {value !== null && (
                  <rect y={100 - height} width="24" height={height} className={styles[metric]} />
                )}
              </svg>
              <time dateTime={point.snapshotDate}>{point.snapshotDate}</time>
            </li>
          );
        })}
      </ul>
    </figure>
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
  const latest = points[points.length - 1];
  const hasMissingValues = points.some(point =>
    point.demandScore === null || point.openJobPostingsCount === null || point.growthRatePct === null
  );

  return (
    <>
      <div className={styles.controls}>
        <div className={styles.region}>
          <label htmlFor={regionId}>Khu vực</label>
          <select id={regionId} value={region} onChange={event => setSelectedRegion(event.target.value)}>
            {regions.map(name => <option key={name} value={name}>{formatRegionLabel(name)}</option>)}
          </select>
        </div>
        <div className={styles.segmented} role="group" aria-label="Cách hiển thị dữ liệu LMI">
          <button type="button" aria-pressed={view === 'chart'} onClick={() => setView('chart')}>Biểu đồ</button>
          <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>Bảng số liệu</button>
        </div>
      </div>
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
          <table aria-label={`Số liệu LMI — ${formatRegionLabel(region)}`}>
            <thead><tr>
              <th scope="col">Ngày thống kê</th>
              <th scope="col">{labels.demandScore}</th>
              <th scope="col">{labels.openJobPostingsCount}</th>
              <th scope="col">Tăng trưởng</th>
            </tr></thead>
            <tbody>{points.map(point => (
              <tr key={point.snapshotDate}>
                <th scope="row"><time dateTime={point.snapshotDate}>{point.snapshotDate}</time></th>
                <td>{formatValue(point.demandScore)}</td>
                <td>{formatValue(point.openJobPostingsCount)}</td>
                <td>{point.growthRatePct === null ? '—' : formatPercent(point.growthRatePct)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {latest && <dl className={styles.meta} aria-label="Chỉ số kỳ mới nhất theo khu vực">
        <div><dt>Kỳ mới nhất</dt><dd>{latest.snapshotDate}</dd></div>
        {latest.marketEvidence && <div><dt>Nguồn và phạm vi</dt><dd>{marketEvidenceLabel(latest.marketEvidence)}</dd></div>}
        {latest.growthRatePct !== null && <div><dt>Tăng trưởng</dt><dd>{formatPercent(latest.growthRatePct)}</dd></div>}
        {latest.competitiveIndex != null && <div><dt>Chỉ số cạnh tranh</dt><dd>{formatValue(latest.competitiveIndex)}</dd></div>}
      </dl>}
      {hasMissingValues && <p className={styles.note}>Dấu — biểu thị giá trị chưa được cập nhật.</p>}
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
      <div className={styles.heading}><h2>Xu hướng thị trường lao động</h2></div>
      {!state ? <p className={styles.note} role="status">Đang tải lịch sử nhu cầu thị trường…</p>
        : 'error' in state ? (
          <div className={styles.note}>
            <p role="alert">Không thể tải lịch sử LMI. {state.error}</p>
            <button type="button" className={styles.retry} onClick={() => setAttempt(n => n + 1)}>Thử lại</button>
          </div>
        ) : state.points.length ? <Series history={state.points} />
          : <p className={styles.note}>Chưa có lịch sử nhu cầu thị trường cho nghề này.</p>}
    </Card>
  );
}
