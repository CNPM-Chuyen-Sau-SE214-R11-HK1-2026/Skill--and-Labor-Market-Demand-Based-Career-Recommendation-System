export type WheelMode = 'groups' | 'occupations';

export interface WheelRow {
  id: number;
  label: string;
  sub: string;
}

export interface TaxonomyWheelState {
  mode: WheelMode;
  activeIndex: number;
  inputValue: string;
  filterQuery: string;
}

export const INITIAL_TAXONOMY_WHEEL_STATE: TaxonomyWheelState = {
  mode: 'groups',
  activeIndex: 0,
  inputValue: '',
  filterQuery: '',
};

function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function filterWheelRows(rows: readonly WheelRow[], filterQuery: string): WheelRow[] {
  const rawQuery = filterQuery.trim().toLowerCase();
  if (!rawQuery) {
    return [...rows];
  }
  const normalizedQuery = normalizeSearchText(filterQuery);
  return rows.filter((row) => {
    const labelLower = row.label.toLowerCase();
    const subLower = row.sub.toLowerCase();
    if (labelLower.includes(rawQuery) || subLower.includes(rawQuery)) {
      return true;
    }
    return (
      normalizeSearchText(row.label).includes(normalizedQuery) ||
      normalizeSearchText(row.sub).includes(normalizedQuery)
    );
  });
}

export function getSafeWheelIndex(activeIndex: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return ((activeIndex % total) + total) % total;
}

export function getWheelDisplayIndices(
  activeIndex: number,
  total: number
): Array<{ index: number; isSelected: boolean }> {
  if (total <= 0) {
    return [];
  }
  const safe = getSafeWheelIndex(activeIndex, total);
  if (total === 1) {
    return [{ index: safe, isSelected: true }];
  }
  if (total === 2) {
    return [
      { index: safe, isSelected: true },
      { index: (safe + 1) % total, isSelected: false },
    ];
  }
  return [-1, 0, 1].map((offset) => ({
    index: (safe + offset + total) % total,
    isSelected: offset === 0,
  }));
}

export function stepTaxonomyWheel(
  state: TaxonomyWheelState,
  allRows: readonly WheelRow[],
  delta: number
): TaxonomyWheelState {
  const visible = filterWheelRows(allRows, state.filterQuery);
  if (visible.length === 0) {
    return state;
  }
  const current = getSafeWheelIndex(state.activeIndex, visible.length);
  const nextIndex = (current + delta + visible.length) % visible.length;
  return {
    ...state,
    activeIndex: nextIndex,
    inputValue: visible[nextIndex].label,
  };
}

export function selectTaxonomyWheelIndex(
  state: TaxonomyWheelState,
  allRows: readonly WheelRow[],
  index: number
): TaxonomyWheelState {
  const visible = filterWheelRows(allRows, state.filterQuery);
  if (visible.length === 0) {
    return state;
  }
  const safeIndex = getSafeWheelIndex(index, visible.length);
  return {
    ...state,
    activeIndex: safeIndex,
    inputValue: visible[safeIndex].label,
  };
}

export function updateTaxonomyWheelInput(
  state: TaxonomyWheelState,
  allRows: readonly WheelRow[],
  nextInputValue: string
): TaxonomyWheelState {
  const visible = filterWheelRows(allRows, nextInputValue);
  const exactIndex = visible.findIndex(
    (row) => row.label.toLowerCase() === nextInputValue.trim().toLowerCase()
  );
  return {
    ...state,
    inputValue: nextInputValue,
    filterQuery: nextInputValue,
    activeIndex: exactIndex >= 0 ? exactIndex : 0,
  };
}

export function switchTaxonomyWheelMode(mode: WheelMode): TaxonomyWheelState {
  return {
    mode,
    activeIndex: 0,
    inputValue: '',
    filterQuery: '',
  };
}

export function resolveTaxonomyWheelTargetPath(
  mode: WheelMode,
  activeRow: WheelRow | undefined
): string {
  if (!activeRow) {
    return '/occupations';
  }
  return mode === 'groups'
    ? `/occupations?groupId=${activeRow.id}`
    : `/occupations/${activeRow.id}`;
}
