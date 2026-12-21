const MAX_SHORT_NAME_LENGTH = 10;

function words(name: string | null | undefined): string[] {
  return (name ?? '').trim().split(/\s+/).filter(Boolean);
}

/** Two-letter avatar initials: first and last word of the full name ("Trần Thị Kim" -> "TK"). */
export function userInitials(name: string | null | undefined, fallback = '?'): string {
  const parts = words(name).map(word => Array.from(word)[0]).filter(Boolean);
  const initials = parts.length > 1 ? parts[0] + parts[parts.length - 1] : parts[0] ?? fallback;
  return initials.toLocaleUpperCase('vi-VN');
}

/** Short display name for the header: the last word of the full name, at most 10 characters. */
export function shortDisplayName(name: string | null | undefined, fallback = 'Tài khoản'): string {
  const all = words(name);
  const last = all[all.length - 1];
  if (!last) return fallback;
  const chars = Array.from(last);
  return chars.length > MAX_SHORT_NAME_LENGTH ? chars.slice(0, MAX_SHORT_NAME_LENGTH - 1).join('') + '…' : last;
}
