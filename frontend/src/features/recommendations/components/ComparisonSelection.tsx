import { createContext, useContext, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

const Selection = createContext<{ ids: number[]; setIds: React.Dispatch<React.SetStateAction<number[]>> } | null>(null);

export function ComparisonProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<number[]>([]);
  return <Selection.Provider value={{ ids, setIds }}>{children}</Selection.Provider>;
}

export function useComparisonSelection() {
  const value = useContext(Selection);
  if (!value) throw new Error('ComparisonProvider is required');
  return value;
}

export function comparisonUrl(ids: number[]) {
  return '/recommendations/compare' + (ids.length ? '?ids=' + ids.join(',') : '');
}

export function ComparisonChoice({ id, title }: { id: number; title: string }) {
  const { ids, setIds } = useComparisonSelection();
  return <label className="career-choice"><input type="checkbox" checked={ids.includes(id)}
    disabled={!ids.includes(id) && ids.length >= 4} aria-label={'So sánh ' + title}
    onChange={() => setIds(current => current.includes(id) ? current.filter(value => value !== id) : current.length < 4 ? [...current, id] : current)} /> So sánh</label>;
}

export function ComparisonTray() {
  const { ids, setIds } = useComparisonSelection();
  const { pathname } = useLocation();
  if (!ids.length || !['/occupations', '/recommendations', '/profile/saved'].includes(pathname)) return null;
  return <section className="career-tray" aria-label="Nghề đang chọn"><strong>Đang chọn {ids.length}/4 nghề</strong>
    <button type="button" onClick={() => setIds([])}>Xóa lựa chọn</button>
    <Link to={comparisonUrl(ids)}>{ids.length === 1 ? 'Chọn thêm nghề' : 'So sánh ' + ids.length + ' nghề'}</Link></section>;
}
