import { useRef } from 'react';
import type { FormEvent } from 'react';

import type { OccupationGroupOption } from '../types/occupation.types';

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
          placeholder="Tìm theo tên nghề hoặc lĩnh vực"
          aria-label="Tìm kiếm nghề nghiệp"
        />
        {value && (
          <button type="button" className="clear-search" onClick={() => {
            onClear();
            inputRef.current?.focus();
          }}>Xóa</button>
        )}
      </div>
      </div><label className="career-search-field">Nhóm nghề
        <select value={groupId ?? ''} onChange={event => onGroup(event.target.value ? Number(event.target.value) : undefined)}>
          <option value="">Tất cả nhóm nghề</option>
          {groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
        </select>
      </label><label className="career-search-field">Sắp xếp
        <select value={sort} onChange={event => onSort(event.target.value)}><option value="title,asc">Tên nghề A–Z</option><option value="demandScore,desc">Nhu cầu cao trước</option><option value="title,desc">Tên nghề Z–A</option></select>
      </label>
      <button className="button button--primary" type="submit">Tìm kiếm</button>
    </form>
  );
}
