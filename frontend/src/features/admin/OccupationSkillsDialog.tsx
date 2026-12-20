import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { adminApi, adminError } from './adminApi';
import type { CatalogItem, OccupationSkillMapping, SkillOption } from './model';
import { useModalDialog } from './useModalDialog';
import styles from './Admin.module.css';
import { ActionButton, OperationNotice } from './AdminActions';
import { ConfirmDialog } from './ConfirmDialog';
import { mutationFeedback } from './mutationFeedback';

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

    async function mutate(operation: string, action: () => Promise<void>) {
        if (lock.current) return;
        lock.current = true;
        setBusy(true);
        setActionError('');
        setMessage('');
        try {
            await action();
        } catch (err) {
            setActionError(mutationFeedback(operation, err, adminError(err)));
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
        const skill = editing ? { name: editing.skillName, code: editing.skillCode } : skills.find(item => item.id === id);
        if (!skill) return;
        const target = `kỹ năng “${skill.name}” (${skill.code}) của nghề “${occupation.label}” (${occupation.code})`;
        const operation = `${editing ? 'cập nhật' : 'gán'} ${target}`;
        const describe = (importance: number, mandatory: boolean) =>
            `${percent.format(importance)}, ${mandatory ? 'bắt buộc' : 'tùy chọn'}`;
        const next = describe(requirements.importanceWeight, requirements.isRequired);
        const transition = editing ? `${describe(editing.importanceWeight, editing.isRequired)} → ${next}` : next;
        void mutate(operation, async () => {
            if (editing) await adminApi.updateMapping(occupation.id, id, requirements);
            else await adminApi.assignSkill(occupation.id, id, requirements);
            edit(null);
            setLoading(true);
            setAttempt(n => n + 1);
            setMessage(`Đã ${operation} (${transition}).`);
        });
    }

    function remove(mapping: OccupationSkillMapping) {
        const operation = `gỡ kỹ năng “${mapping.skillName}” (${mapping.skillCode}) khỏi nghề “${occupation.label}” (${occupation.code})`;
        void mutate(operation, async () => {
            await adminApi.removeMapping(occupation.id, mapping.skillId);
            edit(null);
            setLoading(true);
            setAttempt(n => n + 1);
            setMessage(`Đã ${operation}.`);
        });
    }

    const mappedIds = new Set(mappings.map(mapping => mapping.skillId));
    const available = skills.filter(skill => !mappedIds.has(skill.id));

    return (
        <><dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onCancel={event => {
            event.preventDefault();
            if (lock.current) return;
            if (removing) setRemoving(null);
            else onClose();
        }}>
            <h2 id={titleId}>Kỹ năng của {occupation.label}</h2>
            {loading && <p role="status">Đang tải ánh xạ kỹ năng…</p>}
            {loadError && <p role="alert" className={styles.error}>{loadError}</p>}
            <OperationNotice tone="success">{message}</OperationNotice>
            {!loading && !loadError && (
                <>
                    {mappings.length ? (
                        <ul className={styles.mappingList} aria-label="Kỹ năng đã gán">
                            {mappings.map(mapping => (
                                <li key={mapping.skillId}>
                                    <strong>{mapping.skillName}</strong>
                                    <span>{mapping.skillCode} · {percent.format(mapping.importanceWeight)} · {mapping.isRequired ? 'Bắt buộc' : 'Tùy chọn'}</span>
                                    <div className={styles.actions}>
                                        <ActionButton tone="edit" disabled={busy}
                                            onClick={() => edit(mapping)}>Sửa ánh xạ</ActionButton>
                                        <ActionButton tone="destructive" disabled={busy}
                                            onClick={() => { edit(null); setRemoving(mapping); }}>Gỡ kỹ năng</ActionButton>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : <p>Chưa gán kỹ năng nào.</p>}
                    {!removing && (editing || available.length > 0) && (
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
                                <label className={styles.checkboxLabel}><input type="checkbox" className={styles.checkbox} checked={required}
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
            {!removing && <OperationNotice tone="error">{actionError}</OperationNotice>}
            <div className={styles.actions}>
                {loadError && <button type="button" className={styles.secondary}
                    onClick={() => setAttempt(n => n + 1)}>Thử lại</button>}
                <button type="button" className={styles.secondary} disabled={busy} onClick={onClose}>Đóng</button>
            </div>
        </dialog>
        {removing && <ConfirmDialog title="Gỡ kỹ năng khỏi nghề" tone="destructive" confirmLabel="Xác nhận gỡ"
            prompt={`Gỡ “${removing.skillName}” (${removing.skillCode}) khỏi “${occupation.label}” (${occupation.code})? Yêu cầu kỹ năng và trọng số của nghề này sẽ bị xóa. Kỹ năng vẫn còn trong danh mục.`}
            busy={busy} error={actionError}
            onCancel={() => { setRemoving(null); setActionError(''); }}
            onConfirm={() => remove(removing)} />}
        </>
    );
}
