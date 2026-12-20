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

export function normalizeComparisonIds(rawIds: readonly number[], maxCount: number): number[] {
  const unique: number[] = [];
  for (const id of rawIds) {
    if (Number.isSafeInteger(id) && id > 0 && !unique.includes(id)) {
      unique.push(id);
      if (unique.length >= maxCount) break;
    }
  }
  return unique;
}

export function areSameIdLists(first: readonly number[], second: readonly number[]): boolean {
  return first.length === second.length && first.every((id, index) => id === second[index]);
}

export function resolveComparisonIds(
  urlIdsParam: string | null,
  contextIds: readonly number[],
  parseId: (value: string) => number | null,
  maxCount: number,
  allowContextFallback: boolean
): { ids: number[]; source: 'url' | 'context' | 'empty' } {
  const trimmed = urlIdsParam?.trim() ?? '';
  if (trimmed.length > 0) {
    const parsed = trimmed
      .split(',')
      .map(parseId)
      .filter((id): id is number => id !== null);
    return {
      ids: normalizeComparisonIds(parsed, maxCount),
      source: 'url',
    };
  }
  if (allowContextFallback && contextIds.length > 0) {
    const normalizedContext = normalizeComparisonIds(contextIds, maxCount);
    if (normalizedContext.length > 0) {
      return { ids: normalizedContext, source: 'context' };
    }
  }
  return { ids: [], source: 'empty' };
}

const MAX_COMPARE_SELECTION = 4;
const COMPARISON_TRAY_ROUTES = ['/occupations', '/recommendations', '/profile/saved'] as const;

export function isComparisonTrayVisible(pathname: string, selectionCount: number): boolean {
  return selectionCount > 0 && (COMPARISON_TRAY_ROUTES as readonly string[]).includes(pathname);
}

export function ComparisonChoice({ id, title }: { id: number; title: string }) {
  const { ids, setIds } = useComparisonSelection();
  const isSelected = ids.includes(id);
  const isAtLimit = !isSelected && ids.length >= MAX_COMPARE_SELECTION;
  return <label className="career-choice" title={isAtLimit ? `Đã chọn tối đa ${MAX_COMPARE_SELECTION} nghề` : undefined}><input type="checkbox" checked={isSelected}
    disabled={isAtLimit} aria-label={'So sánh ' + title}
    onChange={() => setIds(current => current.includes(id) ? current.filter(value => value !== id) : current.length < MAX_COMPARE_SELECTION ? [...current, id] : current)} /> So sánh</label>;
}

export function ComparisonTray() {
  const { ids, setIds } = useComparisonSelection();
  const { pathname } = useLocation();
  if (!isComparisonTrayVisible(pathname, ids.length)) return null;
  return <section className="career-tray" aria-label="Nghề đang chọn"><strong>Đang chọn {ids.length}/{MAX_COMPARE_SELECTION} nghề</strong>
    <button type="button" onClick={() => setIds([])}>Xóa lựa chọn</button>
    <Link to={comparisonUrl(ids)}>{ids.length === 1 ? 'Chọn thêm nghề' : 'So sánh ' + ids.length + ' nghề'}</Link></section>;
}
