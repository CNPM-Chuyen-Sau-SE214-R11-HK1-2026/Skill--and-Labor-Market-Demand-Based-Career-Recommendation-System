import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { adminApi, adminError } from './adminApi';
import type { CatalogItem, OccupationSkillMapping, SkillOption } from './model';
import { useModalDialog } from './useModalDialog';
import styles from './Admin.module.css';

const percent = new Intl.NumberFormat('vi-VN', { style: 'percent' });

export function OccupationSkillsDialog({ occupation, onClose }: {
    occupation: CatalogItem;
    onClose: () => void;
}) {
    const titleId = useId();
    const skillInputId = useId();
    const dialog = useModalDialog();
    const form = useRef<HTMLFormElement>(null);
    const lock = useRef(false);
    const [mappings, setMappings] = useState<OccupationSkillMapping[]>([]);
    const [skills, setSkills] = useState<SkillOption[]>([]);
    const [editing, setEditing] = useState<OccupationSkillMapping | null>(null);
    const [removing, setRemoving] = useState<OccupationSkillMapping | null>(null);
    const [skillId, setSkillId] = useState('');
    const [weight, setWeight] = useState('1');
    const [required, setRequired] = useState(true);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [actionError, setActionError] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        if (!document.hidden) setLoading(true);
        setLoadError('');
        Promise.all([adminApi.occupationSkills(occupation.id, signal), adminApi.skills(signal)])
            .then(([items, dictionary]) => {
                if (signal.aborted) return;
                setMappings(items);
                setSkills(dictionary.sort((a, b) => a.name.localeCompare(b.name, 'vi')));
            })
            .catch(err => { if (!signal.aborted) setLoadError(adminError(err)); })
            .finally(() => { if (!signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [occupation.id, attempt]);

    function edit(mapping: OccupationSkillMapping | null) {
        setEditing(mapping);
        setRemoving(null);
        setSkillId('');
        setWeight(mapping?.importanceWeight.toString() ?? '1');
        setRequired(mapping?.isRequired ?? true);
        setActionError('');
        setMessage('');
        if (mapping) requestAnimationFrame(() => form.current?.querySelector('input')?.focus());
    }

    async function mutate(action: () => Promise<void>) {
        if (lock.current) return;
        lock.current = true;
        setBusy(true);
        setActionError('');
        setMessage('');
        try {
            await action();
        } catch (err) {
            setActionError(adminError(err));
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    function save(event: FormEvent) {
        event.preventDefault();
        const id = editing?.skillId ?? Number(skillId);
        if (!id) return;
        const requirements = { importanceWeight: Number(weight), isRequired: required };
        void mutate(async () => {
            if (editing) await adminApi.updateMapping(occupation.id, id, requirements);
            else await adminApi.assignSkill(occupation.id, id, requirements);
            edit(null);
            setLoading(true);
            setAttempt(n => n + 1);
            setMessage('Đã lưu ánh xạ kỹ năng.');
        });
    }

    function remove(mapping: OccupationSkillMapping) {
        void mutate(async () => {
            await adminApi.removeMapping(occupation.id, mapping.skillId);
            edit(null);
            setLoading(true);
            setAttempt(n => n + 1);
            setMessage('Đã gỡ kỹ năng khỏi nghề.');
        });
    }

    const mappedIds = new Set(mappings.map(mapping => mapping.skillId));
    const available = skills.filter(skill => !mappedIds.has(skill.id));

    return (
        <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onCancel={event => {
            event.preventDefault();
            if (lock.current) return;
            if (removing) setRemoving(null);
            else onClose();
        }}>
            <h2 id={titleId}>Kỹ năng của {occupation.label}</h2>
            {loading && <p role="status">Đang tải ánh xạ kỹ năng…</p>}
            {loadError && <p role="alert" className={styles.error}>{loadError}</p>}
            {message && <p role="status" className={styles.success}>{message}</p>}
            {!loading && !loadError && (
                <>
                    {mappings.length ? (
                        <ul className={styles.mappingList} aria-label="Kỹ năng đã gán">
                            {mappings.map(mapping => (
                                <li key={mapping.skillId}>
                                    <strong>{mapping.skillName}</strong>
                                    <span>{mapping.skillCode} · {percent.format(mapping.importanceWeight)} · {mapping.isRequired ? 'Bắt buộc' : 'Tùy chọn'}</span>
                                    <div className={styles.actions}>
                                        <button type="button" className={styles.secondary} disabled={busy}
                                            onClick={() => edit(mapping)}>Sửa ánh xạ</button>
                                        <button type="button" className={styles.secondary} disabled={busy}
                                            onClick={() => { edit(null); setRemoving(mapping); }}>Gỡ kỹ năng</button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : <p>Chưa gán kỹ năng nào.</p>}
                    {removing ? (
                        <section aria-label="Xác nhận gỡ kỹ năng">
                            <p>Gỡ “{removing.skillName}” khỏi nghề này?</p>
                            <div className={styles.actions}>
                                <button type="button" className={styles.secondary} disabled={busy}
                                    onClick={() => { setRemoving(null); setActionError(''); }}>Hủy gỡ</button>
                                <button type="button" className={styles.button} disabled={busy}
                                    onClick={() => remove(removing)}>Xác nhận gỡ</button>
                            </div>
                        </section>
                    ) : (editing || available.length > 0) && (
                        <form ref={form} onSubmit={save}>
                            <h3>{editing ? `Sửa ánh xạ ${editing.skillName}` : 'Gán kỹ năng'}</h3>
                            <fieldset disabled={busy}>
                                {!editing && (
                                    <div className={styles.field}>
                                        <label htmlFor={skillInputId}>Kỹ năng</label>
                                        <select id={skillInputId} required value={skillId} onChange={e => setSkillId(e.target.value)}>
                                            <option value="">Chọn kỹ năng</option>
                                            {available.map(skill => (
                                                <option key={skill.id} value={skill.id}>{skill.name} ({skill.code})</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                                <label className={styles.field}>Trọng số (0–1)
                                    <input type="number" min="0" max="1" step="0.01" required value={weight}
                                        onChange={e => setWeight(e.target.value)} />
                                </label>
                                <label><input type="checkbox" className={styles.checkbox} checked={required}
                                    onChange={e => setRequired(e.target.checked)} /> Bắt buộc</label>
                            </fieldset>
                            <div className={styles.actions}>
                                {editing && <button type="button" className={styles.secondary} disabled={busy}
                                    onClick={() => edit(null)}>Hủy sửa</button>}
                                <button type="submit" className={styles.button} disabled={busy}>
                                    {editing ? 'Lưu ánh xạ' : 'Gán kỹ năng'}
                                </button>
                            </div>
                        </form>
                    )}
                </>
            )}
            {actionError && <p role="alert" className={styles.error}>{actionError}</p>}
            <div className={styles.actions}>
                {loadError && <button type="button" className={styles.secondary}
                    onClick={() => setAttempt(n => n + 1)}>Thử lại</button>}
                <button type="button" className={styles.secondary} disabled={busy} onClick={onClose}>Đóng</button>
            </div>
        </dialog>
    );
}
