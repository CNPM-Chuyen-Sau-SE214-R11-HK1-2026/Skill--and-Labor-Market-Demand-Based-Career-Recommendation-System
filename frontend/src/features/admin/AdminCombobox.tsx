import { useEffect, useId, useRef, useState } from 'react';
import styles from './Admin.module.css';

type Option = { id: string; label: string };
type Props = {
    label: string;
    query: string;
    selectedId: string;
    selectedLabel: string;
    showSelection?: boolean;
    items: Option[];
    loading: boolean;
    error: string;
    page: number;
    hasNext: boolean;
    onQuery(value: string): void;
    onPage(page: number): void;
    onRetry(): void;
    onSelect(item: Option): void;
    placeholder?: string;
    listLabel?: string;
    loadingText?: string;
    emptyText?: string;
};

export function AdminCombobox(props: Props) {
    const id = useId();
    const root = useRef<HTMLDivElement>(null);
    const composing = useRef(false);
    const [draft, setDraft] = useState<string | null>(null);
    const input = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const [index, setIndex] = useState(-1);
    const items = props.loading || props.error ? [] : props.items;
    const active = open ? items[index] : undefined;
    useEffect(() => {
        if (!open) return;
        const dismiss = (event: PointerEvent) => {
            if (event.target instanceof Node && !root.current?.contains(event.target)) {
                setOpen(false);
                setIndex(-1);
            }
        };
        document.addEventListener('pointerdown', dismiss);
        return () => document.removeEventListener('pointerdown', dismiss);
    }, [open]);
    function close() { setOpen(false); setIndex(-1); }
    function choose(item: Option) { props.onSelect(item); input.current?.focus(); close(); }
    function changePage(page: number) { props.onPage(page); setIndex(-1); input.current?.focus(); }
    return <div ref={root} className={styles.combobox} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
    }} onKeyDown={event => {
        if (!composing.current && !event.nativeEvent.isComposing && event.key === 'Escape' && open) { event.preventDefault(); input.current?.focus(); close(); }
    }}>
        <label className={styles.field} htmlFor={id}>{props.label}</label>
        <input ref={input} id={id} role="combobox" aria-autocomplete="list" aria-expanded={open}
            aria-controls={open ? id + '-list' : undefined}
            aria-activedescendant={active ? id + '-' + active.id : undefined}
            aria-describedby={props.showSelection !== false ? id + '-selection' : undefined}
            title={!open ? props.selectedLabel : undefined}
            value={draft ?? (open ? props.query : props.selectedLabel)} placeholder={props.placeholder ?? 'Nhập tên hoặc mã nghề'}
            onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
            onCompositionStart={event => { composing.current = true; setDraft(event.currentTarget.value); }}
            onCompositionEnd={event => {
                composing.current = false;
                setDraft(null);
                setIndex(-1);
                if (event.currentTarget.value !== props.query) props.onQuery(event.currentTarget.value);
            }}
            onChange={event => {
                setOpen(true);
                setIndex(-1);
                if (composing.current) setDraft(event.currentTarget.value);
                else if (event.currentTarget.value !== props.query) props.onQuery(event.currentTarget.value);
            }}
            onKeyDown={event => {
                if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    setOpen(true);
                    if (!items.length) return;
                    const next = event.key === 'ArrowDown' ? Math.min(index + 1, items.length - 1) : index < 0 ? items.length - 1 : Math.max(index - 1, 0);
                    setIndex(next);
                    requestAnimationFrame(() => document.getElementById(id + '-' + items[next].id)?.scrollIntoView({ block: 'nearest' }));
                } else if (event.key === 'Enter' && active) {
                    event.preventDefault();
                    choose(active);
                }
            }} />
        {props.showSelection !== false && <small id={id + '-selection'} title={props.selectedLabel}>{props.selectedLabel ? `Đang xem: ${props.selectedLabel}` : 'Chưa chọn nghề'}</small>}
        {open && <div className={styles.comboPopup}>
            {props.loading ? <p role="status">{props.loadingText ?? 'Đang tìm nghề…'}</p> : props.error ? <p role="alert">Không tải được danh sách. {props.error}</p> : !items.length && <p role="status">{props.emptyText ?? 'Không tìm thấy kết quả phù hợp.'}</p>}
            <ul id={id + '-list'} role="listbox" aria-label={props.listLabel ?? 'Kết quả nghề nghiệp'} aria-busy={props.loading}>
                {items.map((item, i) => <li key={item.id} id={id + '-' + item.id} role="option"
                    aria-selected={props.selectedId === item.id} data-highlighted={i === index}
                    onMouseDown={event => event.preventDefault()} onClick={() => choose(item)}>{item.label}</li>)}
            </ul>
            {props.error ? <button type="button" className={styles.secondary} onMouseDown={event => event.preventDefault()} onClick={() => { props.onRetry(); input.current?.focus(); }}>Thử lại</button>
                : <div className={styles.occupationPager}>
                    <button type="button" className={styles.secondary} disabled={props.loading || !props.page} onMouseDown={event => event.preventDefault()} onClick={() => changePage(props.page - 1)}>Trang trước</button>
                    <span>Trang {props.page + 1}</span>
                    <button type="button" className={styles.secondary} disabled={props.loading || !props.hasNext} onMouseDown={event => event.preventDefault()} onClick={() => changePage(props.page + 1)}>Trang sau</button>
                </div>}
        </div>}
    </div>;
}
