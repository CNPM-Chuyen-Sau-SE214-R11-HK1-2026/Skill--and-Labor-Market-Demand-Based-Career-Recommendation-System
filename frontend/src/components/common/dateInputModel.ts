/** Pure date-field logic shared by DateInput and its regression tests (no React, no DOM). */

export const pad = (value: number) => String(value).padStart(2, '0');
export const isoOf = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;

/** `yyyy-MM-dd` → `dd/MM/yyyy`; anything else → ''. */
export function toDisplay(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}

/** `d/M/yyyy` → `yyyy-MM-dd`, or null when the text is incomplete or names a day that does not exist. */
export function toIso(text: string): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return isoOf(year, month - 1, day);
}

/** Keeps only digits (at most 8) and inserts the slashes: "1205" → "12/05". */
export function maskDate(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

/** True once the masked text is long enough to be judged while the user is still typing (empty or 8 digits). */
export function readyToCommit(masked: string): boolean {
  const digits = masked.replace(/\D/g, '').length;
  return digits === 0 || digits === 8;
}

export const FORMAT_ERROR = 'Nhập ngày theo dạng dd/mm/yyyy.';

export type DateEvaluation =
  | { kind: 'clear' }
  | { kind: 'set'; iso: string }
  | { kind: 'invalid'; error: string };

/** Decides what a typed text means for the field value, given the optional ISO bounds. */
export function evaluateDateText(text: string, min?: string, max?: string): DateEvaluation {
  if (!text.trim()) return { kind: 'clear' };
  const iso = toIso(text);
  if (!iso) return { kind: 'invalid', error: FORMAT_ERROR };
  if (min && iso < min) return { kind: 'invalid', error: `Chọn ngày từ ${toDisplay(min)} trở đi.` };
  if (max && iso > max) return { kind: 'invalid', error: `Chọn ngày đến ${toDisplay(max)} trở về trước.` };
  return { kind: 'set', iso };
}

export interface DateCommitResult {
  /** Text the input should show afterwards. */
  text: string;
  /** Error to show, or '' for none. */
  error: string;
  /** New value to report through onChange, or null when the value stays as it is. */
  change: string | null;
}

/**
 * Applies typed text to the current value. While typing (`onBlur` false) a bad entry keeps its text so the user
 * can correct it. On blur the shown text is reset to the real value, so the field never displays a date that the
 * filter is not using.
 */
export function commitDateText(text: string, value: string, options: { min?: string; max?: string; onBlur: boolean }): DateCommitResult {
  const result = evaluateDateText(text, options.min, options.max);
  if (result.kind === 'clear') return { text: '', error: '', change: value ? '' : null };
  if (result.kind === 'set') return { text: toDisplay(result.iso), error: '', change: result.iso !== value ? result.iso : null };
  if (!options.onBlur) return { text, error: result.error, change: null };
  return {
    text: toDisplay(value),
    error: `${result.error} ${value ? `Đã giữ ngày ${toDisplay(value)}.` : 'Đã để trống.'}`,
    change: null,
  };
}
