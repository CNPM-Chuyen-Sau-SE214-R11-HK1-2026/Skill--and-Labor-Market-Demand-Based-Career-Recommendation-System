import { useId, useRef, useState, type DragEvent } from 'react';
import styles from './FileDropzone.module.css';

export type FileKind = 'pdf' | 'docx' | 'txt';

const KIND_INFO: Record<FileKind, { ext: string; mimes: string[]; label: string }> = {
  pdf: { ext: '.pdf', mimes: ['application/pdf'], label: 'PDF' },
  docx: { ext: '.docx', mimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'], label: 'DOCX' },
  txt: { ext: '.txt', mimes: ['text/plain'], label: 'TXT' },
};

export function formatFileSize(bytes: number): string {
  return bytes < 1048576
    ? `${Math.max(1, Math.ceil(bytes / 1024))} KB`
    : `${(bytes / 1048576).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} MB`;
}

function kindOf(file: File, kinds: FileKind[]): FileKind | undefined {
  const name = file.name.toLowerCase();
  return kinds.find(kind => name.endsWith(KIND_INFO[kind].ext));
}

async function startsWith(file: File, signature: number[]): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, signature.length).arrayBuffer());
  return signature.every((byte, index) => head[index] === byte);
}

/** Checks extension, browser MIME type, size and the file's leading bytes. Returns an error message or null. */
export async function validateFile(file: File, kinds: FileKind[], maxBytes: number): Promise<string | null> {
  const allowed = kinds.map(kind => KIND_INFO[kind].label).join(', ');
  const kind = kindOf(file, kinds);
  if (!kind) return `Tệp "${file.name}" không đúng định dạng. Chỉ nhận ${allowed}.`;
  if (file.type && !KIND_INFO[kind].mimes.includes(file.type)) return `Tệp "${file.name}" không phải ${KIND_INFO[kind].label} hợp lệ.`;
  if (file.size === 0) return `Tệp "${file.name}" đang trống.`;
  if (file.size > maxBytes) return `Tệp "${file.name}" (${formatFileSize(file.size)}) vượt quá giới hạn ${formatFileSize(maxBytes)}.`;
  if (kind === 'pdf' && !(await startsWith(file, [0x25, 0x50, 0x44, 0x46, 0x2d]))) return `Tệp "${file.name}" không phải PDF hợp lệ.`;
  if (kind === 'docx' && !(await startsWith(file, [0x50, 0x4b, 0x03, 0x04]))) return `Tệp "${file.name}" không phải DOCX hợp lệ.`;
  return null;
}

interface FileDropzoneProps {
  kinds: FileKind[];
  maxBytes: number;
  file: File | null;
  onFile: (file: File | null) => void;
  /** Called with a message when a chosen file is rejected, or null when a valid file is accepted. */
  onError?: (message: string | null) => void;
  disabled?: boolean;
  label?: string;
  compact?: boolean;
}

export function FileDropzone({ kinds, maxBytes, file, onFile, onError, disabled = false, label = 'Chọn tệp', compact = false }: FileDropzoneProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accept = kinds.flatMap(kind => [KIND_INFO[kind].ext, ...KIND_INFO[kind].mimes]).join(',');
  const allowed = kinds.map(kind => KIND_INFO[kind].label).join(', ');

  async function take(next: File | undefined) {
    if (!next || disabled) return;
    const problem = await validateFile(next, kinds, maxBytes);
    setError(problem);
    onError?.(problem);
    if (!problem) onFile(next);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files.length > 1) {
      const message = 'Chỉ chọn một tệp mỗi lần.';
      setError(message);
      onError?.(message);
      return;
    }
    void take(event.dataTransfer.files[0]);
  }

  const kind = file ? kindOf(file, kinds) : undefined;
  return (
    <div className={styles.root}>
      {file ? (
        <div className={styles.fileRow}>
          <span className={styles.badge} data-kind={kind}>{kind ? KIND_INFO[kind].label : 'FILE'}</span>
          <span className={styles.fileMeta}><strong title={file.name}>{file.name}</strong><small>{formatFileSize(file.size)} · Sẵn sàng</small></span>
          <button type="button" className={styles.change} disabled={disabled} onClick={() => input.current?.click()}>Đổi tệp</button>
          <button type="button" className={styles.remove} disabled={disabled} aria-label={`Bỏ chọn ${file.name}`}
            onClick={() => { onFile(null); setError(null); onError?.(null); }}>✕</button>
        </div>
      ) : (
        <label htmlFor={id} className={`${styles.zone} ${compact ? styles.compact : ''}`} data-dragging={dragging || undefined} data-disabled={disabled || undefined}
          onDragOver={event => { event.preventDefault(); if (!disabled) setDragging(true); }}
          onDragLeave={() => setDragging(false)} onDrop={onDrop}
          tabIndex={disabled ? -1 : 0} role="button" aria-disabled={disabled || undefined}
          onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); input.current?.click(); } }}>
          <span className={styles.icon} aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5a4 4 0 0 1-.5 9.5M12 12v8M8.5 15.5 12 12l3.5 3.5" /></svg>
          </span>
          <span className={styles.text}><strong>{label}</strong> hoặc kéo thả vào đây</span>
          <span className={styles.hint}>{allowed} · tối đa {formatFileSize(maxBytes)}</span>
        </label>
      )}
      <input ref={input} id={id} type="file" accept={accept} hidden disabled={disabled}
        onChange={event => { const next = event.target.files?.[0]; event.target.value = ''; void take(next); }} />
      {error && <p className={styles.error} role="alert">{error}</p>}
    </div>
  );
}
