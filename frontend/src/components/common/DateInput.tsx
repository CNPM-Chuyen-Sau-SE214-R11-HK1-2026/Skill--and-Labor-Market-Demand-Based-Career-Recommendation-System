import { useEffect, useId, useRef, useState } from 'react';
import styles from './DateInput.module.css';

interface DateInputProps {
  label: string;
  /** ISO date `yyyy-MM-dd`, or '' when empty. */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  /** Earliest selectable ISO date; earlier days are locked in the calendar. */
  min?: string;
  /** Latest selectable ISO date; later days are locked in the calendar. */
  max?: string;
  disabled?: boolean;
  required?: boolean;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const pad = (value: number) => String(value).padStart(2, '0');
const isoOf = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;
const parts = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return { y, m: m - 1, d }; };
const todayIso = () => { const now = new Date(); return isoOf(now.getFullYear(), now.getMonth(), now.getDate()); };
const shiftDays = (iso: string, days: number) => {
  const { y, m, d } = parts(iso);
  const date = new Date(Date.UTC(y, m, d + days));
  return isoOf(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
};
const shiftMonths = (iso: string, months: number) => {
  const { y, m, d } = parts(iso);
  const target = new Date(Date.UTC(y, m + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return isoOf(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d, last));
};

const toDisplay = (iso: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
};

function toIso(text: string): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return isoOf(year, month - 1, day);
}

/** Date field shown as dd/MM/yyyy whatever the browser locale, with a project-styled calendar popover. */
export function DateInput({ label, value, onChange, id, min, max, disabled, required }: DateInputProps) {
  const fallbackId = useId();
  const inputId = id ?? `date-${fallbackId}`;
  const gridId = `${inputId}-calendar`;
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(toDisplay(value));
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [focusDay, setFocusDay] = useState(value || todayIso());

  useEffect(() => { setText(toDisplay(value)); setError(''); }, [value]);

  const outOfRange = (iso: string) => Boolean((min && iso < min) || (max && iso > max));
  const clampToRange = (iso: string) => (min && iso < min ? min : max && iso > max ? max : iso);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  useEffect(() => {
    if (open) grid.current?.querySelector<HTMLButtonElement>(`[data-iso="${focusDay}"]`)?.focus();
  }, [open, focusDay]);

  function openCalendar() {
    setFocusDay(clampToRange(value || todayIso()));
    setOpen(current => !current);
  }

  function close(restoreFocus = true) {
    setOpen(false);
    if (restoreFocus) toggle.current?.focus();
  }

  function pick(iso: string) {
    if (outOfRange(iso)) return;
    setError('');
    if (iso !== value) onChange(iso);
    close();
  }

  function commit(next: string) {
    if (!next.trim()) { setError(''); if (value) onChange(''); return; }
    const iso = toIso(next);
    if (!iso) { setError('Nhập ngày theo dạng dd/mm/yyyy.'); return; }
    if (outOfRange(iso)) {
      setError(min && iso < min ? `Chọn ngày từ ${toDisplay(min)} trở đi.` : `Chọn ngày đến ${toDisplay(max ?? '')} trở về trước.`);
      return;
    }
    setError('');
    if (iso !== value) onChange(iso);
  }

  function typed(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    const masked = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
    setText(masked);
    if (digits.length === 8 || digits.length === 0) commit(masked);
  }

  function onGridKey(event: React.KeyboardEvent) {
    const moves: Record<string, () => string> = {
      ArrowLeft: () => shiftDays(focusDay, -1), ArrowRight: () => shiftDays(focusDay, 1),
      ArrowUp: () => shiftDays(focusDay, -7), ArrowDown: () => shiftDays(focusDay, 7),
      PageUp: () => shiftMonths(focusDay, -1), PageDown: () => shiftMonths(focusDay, 1),
    };
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    const move = moves[event.key];
    if (move) { event.preventDefault(); setFocusDay(move()); }
  }

  const { y, m } = parts(focusDay);
  const firstWeekday = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((firstWeekday + daysInMonth) / 7) * 7 }, (_, i) => shiftDays(isoOf(y, m, 1), i - firstWeekday));
  const today = todayIso();
  const prevMonthLocked = Boolean(min && isoOf(y, m, 1) <= min);
  const nextMonthLocked = Boolean(max && isoOf(y, m, daysInMonth) >= max);
  const monthTitle = `Tháng ${m + 1}, ${y}`;

  return (
    <div className={styles.root} ref={root}>
      <label htmlFor={inputId} className={styles.label}>{label}</label>
      <div className={styles.control} data-invalid={error ? true : undefined} data-open={open || undefined}>
        <input id={inputId} className={styles.input} value={text} inputMode="numeric" placeholder="dd/mm/yyyy"
          disabled={disabled} required={required} aria-invalid={error ? true : undefined}
          onChange={event => typed(event.target.value)} onBlur={() => commit(text)}
          onKeyDown={event => { if (event.key === 'ArrowDown' && event.altKey) { event.preventDefault(); openCalendar(); } }} />
        <button ref={toggle} type="button" className={styles.calendar} disabled={disabled}
          aria-label={`Mở lịch chọn ${label.toLowerCase()}`} aria-expanded={open} aria-controls={gridId} aria-haspopup="dialog"
          onClick={openCalendar}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v3M17 3v3M4 8h16M5 5h14v15H5z" /></svg>
        </button>
      </div>
      {open && (
        <div className={styles.popover} role="dialog" aria-modal="false" aria-label={`Chọn ${label.toLowerCase()}`} id={gridId}>
          <div className={styles.popHead}>
            <button type="button" className={styles.navButton} aria-label="Tháng trước" disabled={prevMonthLocked}
              onClick={() => setFocusDay(clampToRange(shiftMonths(focusDay, -1)))}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
            </button>
            <strong aria-live="polite">{monthTitle}</strong>
            <button type="button" className={styles.navButton} aria-label="Tháng sau" disabled={nextMonthLocked}
              onClick={() => setFocusDay(clampToRange(shiftMonths(focusDay, 1)))}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
            </button>
          </div>
          <div className={styles.weekdays} aria-hidden="true">{WEEKDAYS.map(day => <span key={day}>{day}</span>)}</div>
          <div className={styles.days} ref={grid} role="grid" aria-label={monthTitle} onKeyDown={onGridKey}>
            {cells.map(iso => {
              const locked = outOfRange(iso);
              const inMonth = parts(iso).m === m;
              return (
                <button key={iso} type="button" data-iso={iso} className={styles.day}
                  tabIndex={iso === focusDay ? 0 : -1} disabled={locked}
                  data-outside={!inMonth || undefined} data-today={iso === today || undefined}
                  aria-selected={iso === value} aria-label={`${toDisplay(iso)}${locked ? ', không thể chọn' : ''}`}
                  onFocus={() => setFocusDay(iso)} onClick={() => pick(iso)}>
                  {parts(iso).d}
                </button>
              );
            })}
          </div>
          <div className={styles.popFoot}>
            <button type="button" className={styles.footButton} onClick={() => { if (value) onChange(''); setText(''); close(); }}>Xóa</button>
            <button type="button" className={styles.footButton} disabled={outOfRange(today)} onClick={() => pick(today)}>Hôm nay</button>
          </div>
        </div>
      )}
      {error && <span className={styles.error} role="alert">{error}</span>}
    </div>
  );
}
