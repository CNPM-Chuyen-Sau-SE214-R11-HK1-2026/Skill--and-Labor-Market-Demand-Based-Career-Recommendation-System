import { useRef } from 'react';
import type { FormEvent } from 'react';

import type { OccupationGroupOption } from '../types/occupation.types';
import { Select } from '../../../components/common/Select';

const SORT_OPTIONS = [
  { value: 'title,asc', label: 'Tên nghề A–Z' },
  { value: 'demandScore,desc', label: 'Nhu cầu cao trước' },
  { value: 'title,desc', label: 'Tên nghề Z–A' },
];

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  groups: OccupationGroupOption[];
  groupId?: number;
  onGroup: (id?: number) => void;
  sort: string;
  onSort: (sort: string) => void;
}

export function SearchBar({ value, onChange, onSubmit, onClear, sort, onSort, groups, groupId, onGroup }: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form className="search-form" role="search" onSubmit={submit}>
      <div className="career-search-field"><label htmlFor="career-query">Tìm nghề nghiệp</label>
      <div className="search-input">
        <span className="search-icon" aria-hidden="true" />
        <input
          id="career-query" ref={inputRef}
          type="text"
          enterKeyHint="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Tìm theo tên hoặc mã nghề"
          aria-label="Tìm kiếm nghề nghiệp"
        />
        {value && (
          <button type="button" className="clear-search" onClick={() => {
            onClear();
            inputRef.current?.focus();
          }}>Xóa</button>
        )}
      </div>
      </div>
      <Select className="career-search-field" label="Nhóm nghề" value={groupId == null ? '' : String(groupId)}
        onChange={next => onGroup(next ? Number(next) : undefined)}
        options={[{ value: '', label: 'Tất cả nhóm nghề' }, ...groups.map(group => ({ value: String(group.id), label: group.name }))]} />
      <Select className="career-search-field" label="Sắp xếp" value={sort} onChange={onSort} options={SORT_OPTIONS} />
      <button className="button button--primary" type="submit">Tìm kiếm</button>
    </form>
  );
}
