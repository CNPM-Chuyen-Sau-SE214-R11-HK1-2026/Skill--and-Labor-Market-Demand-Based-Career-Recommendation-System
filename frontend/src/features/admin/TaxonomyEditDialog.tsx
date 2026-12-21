import { useEffect, useId, useRef, useState } from 'react';
import { Select } from '../../components/common/Select';
import type { FormEvent } from 'react';
import { adminApi, adminError } from './adminApi';
import type { CatalogItem, CatalogOption, SkillInput } from './model';
import { useModalDialog } from './useModalDialog';
import styles from './Admin.module.css';
import { mutationFeedback } from './mutationFeedback';
import { OperationNotice } from './AdminActions';

type Draft = {
    code: string;
    label: string;
    description: string;
    groupId: string;
    industry: string;
    entry: string;
    mid: string;
    skillType: SkillInput['skillType'];
};
const blank: Draft = {
    code: '', label: '', description: '', groupId: '', industry: '', entry: '', mid: '', skillType: 'TECHNICAL',
};
const skillTypes = { TECHNICAL: 'Kỹ thuật', SOFT: 'Kỹ năng mềm', DOMAIN: 'Chuyên ngành' };

interface Props {
    kind: 'occupation' | 'skill';
    row?: CatalogItem;
    onClose: () => void;
    onSaved: (label: string, code: string, id?: number) => void;
}

export function TaxonomyEditDialog({ kind, row, onClose, onSaved }: Props) {
    const isOccupation = kind === 'occupation';
    const titleId = useId();
    const dialog = useModalDialog();
    const lock = useRef(false);
    const closeButton = useRef<HTMLButtonElement>(null);
    const keepEditingButton = useRef<HTMLButtonElement>(null);
    const [draft, setDraft] = useState<Draft>(blank);
    const [initialDraft, setInitialDraft] = useState<Draft>(blank);
    const [options, setOptions] = useState<CatalogOption[]>([]);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    const [ready, setReady] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        setLoading(true);
        setError('');
        const load = async () => {
            try {
                if (isOccupation) {
                    const [groups, detail] = await Promise.all([
                        adminApi.occupationGroups(signal),
                        row ? adminApi.occupationForEdit(row.id, signal) : null,
                    ]);
                    if (signal.aborted) return;
                    setOptions(groups);
                    if (detail) {
                        const loadedDraft = {
                            ...blank, code: detail.code, label: detail.title,
                            description: detail.description ?? '', groupId: detail.groupId?.toString() ?? '',
                            industry: detail.industry ?? '', entry: detail.entrySalaryAvg?.toString() ?? '',
                            mid: detail.midSalaryAvg?.toString() ?? '',
                        };
                        setDraft(loadedDraft);
                        setInitialDraft(loadedDraft);
                    }
                } else {
                    const [categories, detail] = await Promise.all([
                        adminApi.skillCategories(signal),
                        row ? adminApi.skillForEdit(row.id, signal) : null,
                    ]);
                    if (signal.aborted) return;
                    setOptions(categories);
                    if (detail) {
                        const loadedDraft = {
                            ...blank, code: detail.code, label: detail.name, description: detail.description ?? '',
                            groupId: detail.categoryId?.toString() ?? '', skillType: detail.skillType ?? blank.skillType,
                        };
                        setDraft(loadedDraft);
                        setInitialDraft(loadedDraft);
                    }
                }
                setReady(true);
            } catch (err) {
                if (!signal.aborted) setError(adminError(err));
            } finally {
                if (!signal.aborted) setLoading(false);
            }
        };
        void load();
        return () => controller.abort();
    }, [isOccupation, row, attempt]);

    function field<K extends keyof Draft>(key: K, value: Draft[K]) {
        setDraft(prev => ({ ...prev, [key]: value }));
    }

    const dirty = ready && JSON.stringify(draft) !== JSON.stringify(initialDraft);
    const [confirmDiscard, setConfirmDiscard] = useState(false);

    useEffect(() => {
        if (confirmDiscard) keepEditingButton.current?.focus();
    }, [confirmDiscard]);

    function requestClose() {
        if (lock.current) return;
        if (dirty) setConfirmDiscard(true);
        else onClose();
    }

    async function save(event: FormEvent) {
        event.preventDefault();
        if (!ready || lock.current) return;
        const code = draft.code.trim();
        const label = draft.label.trim();
        if (!code || !label) {
            setError('Mã và tên không được bỏ trống.');
            return;
        }
        const groupId = draft.groupId ? Number(draft.groupId) : undefined;
        const entry = draft.entry === '' ? undefined : Number(draft.entry);
        const mid = draft.mid === '' ? undefined : Number(draft.mid);
        if (entry !== undefined && mid !== undefined && entry > mid) {
            setError('Lương mới vào nghề phải nhỏ hơn hoặc bằng lương có kinh nghiệm.');
            return;
        }
        lock.current = true;
        setBusy(true);
        setError('');
        try {
            let savedId: number | undefined;
            const description = draft.description.trim();
            if (isOccupation) {
                const response = await adminApi.saveOccupation(row?.id ?? null, {
                    code, title: label, description, groupId, industry: draft.industry.trim() || undefined,
                    entrySalaryAvg: entry, midSalaryAvg: mid,
                });
                savedId = response.data.id;
            } else {
                await adminApi.saveSkill(row?.id ?? null, {
                    code, name: label, description, categoryId: groupId, skillType: draft.skillType,
                });
            }
            onSaved(label, code, savedId);
        } catch (err) {
            setError(mutationFeedback(`${row ? 'cập nhật' : 'tạo'} ${isOccupation ? 'nghề nghiệp' : 'kỹ năng'} “${label}” (${code})`, err, adminError(err)));
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    return (
        <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onCancel={event => {
            event.preventDefault();
            requestClose();
        }}>
            <form onSubmit={save}>
                <h2 id={titleId}>{row ? 'Chỉnh sửa' : 'Thêm'} {isOccupation ? 'nghề nghiệp' : 'kỹ năng'}</h2>
                {loading && <p role="status">Đang tải dữ liệu biểu mẫu…</p>}
                {ready && (
                    <fieldset disabled={busy}>
                        <label className={styles.field}>Mã
                            <input required maxLength={50} value={draft.code} onChange={e => field('code', e.target.value)} />
                        </label>
                        <label className={styles.field}>Tên
                            <input required maxLength={isOccupation ? 200 : 150} value={draft.label}
                                onChange={e => field('label', e.target.value)} />
                        </label>
                        <label className={styles.field}>Mô tả
                            <textarea value={draft.description} onChange={e => field('description', e.target.value)} />
                        </label>
                        <Select className={styles.field} label={isOccupation ? 'Nhóm nghề' : 'Danh mục kỹ năng'} value={String(draft.groupId)} onChange={value => field('groupId', value)} options={[{ value: '', label: 'Không phân nhóm' }, ...options.map(option => ({ value: String(option.id), label: option.name }))]} />
                        {isOccupation ? (
                            <>
                                <label className={styles.field}>Ngành
                                    <input maxLength={100} value={draft.industry} onChange={e => field('industry', e.target.value)} />
                                </label>
                                <label className={styles.field}>Lương trung bình mới vào nghề (VND/tháng)
                                    <input type="number" min="0" max="9999999999.99" step="0.01" value={draft.entry}
                                        onChange={e => field('entry', e.target.value)} />
                                </label>
                                <label className={styles.field}>Lương trung bình có kinh nghiệm (VND/tháng)
                                    <input type="number" min="0" max="9999999999.99" step="0.01" value={draft.mid}
                                        onChange={e => field('mid', e.target.value)} />
                                </label>
                                <p className={styles.muted}>Nhập số VND nguyên đơn vị, ví dụ 15000000 = 15.000.000 VND/tháng. Để trống nếu chưa cập nhật; số 0 là giá trị thực.</p>
                            </>
                        ) : (
                            <Select className={styles.field} label="Loại kỹ năng" value={draft.skillType} onChange={value => field('skillType', value as SkillInput['skillType'])} options={Object.entries(skillTypes).map(([value, label]) => ({ value, label }))} />
                        )}
                    </fieldset>
                )}
                <OperationNotice tone="error">{error}</OperationNotice>
                {confirmDiscard && <section className={styles.notice} role="alert" aria-label="Xác nhận bỏ thay đổi">
                    <p>Bạn có thay đổi chưa lưu. Bỏ các thay đổi này?</p>
                    <div className={styles.actions}>
                        <button ref={keepEditingButton} type="button" className={styles.secondary} disabled={busy} onClick={() => {
                            setConfirmDiscard(false);
                            requestAnimationFrame(() => closeButton.current?.focus());
                        }}>Tiếp tục chỉnh sửa</button>
                        <button type="button" className={styles.button} disabled={busy} onClick={onClose}>Bỏ thay đổi</button>
                    </div>
                </section>}
                <div className={styles.actions}>
                    <button ref={closeButton} type="button" className={styles.secondary} disabled={busy} onClick={requestClose}>Đóng</button>
                    {!ready && !loading && (
                        <button type="button" className={styles.button} onClick={() => setAttempt(n => n + 1)}>Thử lại</button>
                    )}
                    {ready && <button type="submit" className={styles.button} disabled={busy || confirmDiscard}>{busy ? 'Đang lưu…' : 'Lưu'}</button>}
                </div>
            </form>
        </dialog>
    );
}
