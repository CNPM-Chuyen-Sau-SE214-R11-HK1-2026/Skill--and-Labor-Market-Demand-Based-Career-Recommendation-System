const LOCALE_VI = 'vi-VN';
const DEFAULT_CURRENCY = 'VND';
const MILLION_VND = 1_000_000;
const FALLBACK_MISSING = 'Chưa cập nhật';

const integerFormatter = new Intl.NumberFormat(LOCALE_VI, {
  maximumFractionDigits: 0,
});

const scoreFormatter = new Intl.NumberFormat(LOCALE_VI, {
  maximumFractionDigits: 1,
});

const metricFormatter = new Intl.NumberFormat(LOCALE_VI, {
  maximumFractionDigits: 2,
});

const millionFormatter = new Intl.NumberFormat(LOCALE_VI, {
  maximumFractionDigits: 1,
});

function normalizeCurrency(currency?: string | null): string {
  const normalized = currency?.trim().toUpperCase();
  return normalized || DEFAULT_CURRENCY;
}

export function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '0';
  }
  return scoreFormatter.format(value);
}

export function formatMetric(value: number | null | undefined, emptyLabel = FALLBACK_MISSING): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return emptyLabel;
  }
  return metricFormatter.format(value);
}

export function formatInteger(value: number | null | undefined, emptyLabel = FALLBACK_MISSING): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return emptyLabel;
  }
  return integerFormatter.format(value);
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return FALLBACK_MISSING;
  }
  const prefix = value > 0 ? '+' : '';
  const formatted = new Intl.NumberFormat(LOCALE_VI, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
  return `${prefix}${formatted}%`;
}

export function formatRatioPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return FALLBACK_MISSING;
  }
  return new Intl.NumberFormat(LOCALE_VI, {
    style: 'percent',
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatVnd(
  value: number | null | undefined,
  currency?: string | null,
  emptyLabel = FALLBACK_MISSING
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return emptyLabel;
  }
  const code = normalizeCurrency(currency);
  if (code === DEFAULT_CURRENCY) {
    if (Math.abs(value) >= MILLION_VND) {
      return `${millionFormatter.format(value / MILLION_VND)} triệu ₫`;
    }
    return `${integerFormatter.format(value)} ₫`;
  }
  return new Intl.NumberFormat(LOCALE_VI, {
    style: 'currency',
    currency: code,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatVndRange(
  min: number | null | undefined,
  max: number | null | undefined,
  currency?: string | null,
  emptyLabel = FALLBACK_MISSING
): string {
  const hasMin = typeof min === 'number' && Number.isFinite(min);
  const hasMax = typeof max === 'number' && Number.isFinite(max);
  if (!hasMin && !hasMax) {
    return emptyLabel;
  }
  const code = normalizeCurrency(currency);
  if (!hasMin) {
    return `Đến ${formatVnd(max, code, emptyLabel)}`;
  }
  if (!hasMax) {
    return `Từ ${formatVnd(min, code, emptyLabel)}`;
  }
  if (code === DEFAULT_CURRENCY && Math.abs(min) >= MILLION_VND && Math.abs(max) >= MILLION_VND) {
    const minText = millionFormatter.format(min / MILLION_VND);
    const maxText = millionFormatter.format(max / MILLION_VND);
    if (minText === maxText) {
      return `${minText} triệu ₫`;
    }
    return `${minText}–${maxText} triệu ₫`;
  }
  return `${formatVnd(min, code, emptyLabel)} – ${formatVnd(max, code, emptyLabel)}`;
}

/** Formats an ISO date (YYYY-MM-DD, optionally with time) as dd/MM/yyyy without timezone shifts. */
export function formatDateVi(value: string | null | undefined, emptyLabel = FALLBACK_MISSING): string {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    return value?.trim() ? value : emptyLabel;
  }
  return `${match[3]}/${match[2]}/${match[1]}`;
}

const VIETNAM_TIME_ZONE = 'Asia/Ho_Chi_Minh';
const dateTimeParts = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: VIETNAM_TIME_ZONE,
});

/** Formats a timestamp as `dd/MM/yyyy HH:mm` in Vietnam time. */
export function formatDateTimeVi(value: string | number | Date | null | undefined, emptyLabel = FALLBACK_MISSING): string {
  if (value === null || value === undefined || value === '') return emptyLabel;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return emptyLabel;
  const part = (type: Intl.DateTimeFormatPartTypes) => dateTimeParts.formatToParts(date).find(p => p.type === type)?.value ?? '';
  return `${part('day')}/${part('month')}/${part('year')} ${part('hour')}:${part('minute')}`;
}

/** Formats a UTC timestamp as `MM/yyyy` (chart axes). */
export function formatMonthVi(value: number | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  return `${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
}
