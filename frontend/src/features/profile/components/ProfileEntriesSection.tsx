import React, { useCallback, useEffect, useState } from 'react';
import { Button } from '../../../components/common/Button';
import {
  createProfileEntry,
  deleteProfileEntry,
  extractProfileErrorMessage,
  getProfileEntries,
  updateProfileEntry,
} from '../services/profileService';
import type {
  ProfileEntry,
  ProfileEntryRequest,
  ProfileEntryType,
} from '../types/profile.types';
import { PROFILE_ENTRY_TYPE_OPTIONS } from '../types/profile.types';
import styles from './ProfileExtras.module.css';

interface ProfileEntriesSectionProps {
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const EMPTY_FORM: ProfileEntryRequest = {
  entryType: 'EDUCATION',
  title: '',
  organization: '',
  location: '',
  startDate: '',
  endDate: '',
  current: false,
  description: '',
  credentialUrl: '',
};

const TYPE_LABELS: Record<ProfileEntryType, string> = {
  EDUCATION: 'Học vấn',
  EXPERIENCE: 'Kinh nghiệm',
  CERTIFICATION: 'Chứng chỉ',
  PROJECT: 'Dự án',
  ACHIEVEMENT: 'Thành tựu',
};

export const ProfileEntriesSection: React.FC<ProfileEntriesSectionProps> = ({ onNotify }) => {
  const [entries, setEntries] = useState<ProfileEntry[]>([]);
  const [filterType, setFilterType] = useState<ProfileEntryType | 'ALL'>('ALL');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [showForm, setShowForm] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ProfileEntryRequest>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const loadEntries = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getProfileEntries(filterType === 'ALL' ? undefined : filterType);
      setEntries(data);
    } catch (error) {
      onNotify('error', extractProfileErrorMessage(error, 'Không thể tải danh sách học vấn & kinh nghiệm.'));
    } finally {
      setIsLoading(false);
    }
  }, [filterType, onNotify]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      entryType: filterType === 'ALL' ? 'EDUCATION' : filterType,
    });
    setFormError(null);
    setShowForm(true);
  };

  const openEdit = (entry: ProfileEntry) => {
    setEditingId(entry.id);
    setForm({
      entryType: entry.entryType,
      title: entry.title,
      organization: entry.organization ?? '',
      location: entry.location ?? '',
      startDate: entry.startDate ?? '',
      endDate: entry.endDate ?? '',
      current: entry.current,
      description: entry.description ?? '',
      credentialUrl: entry.credentialUrl ?? '',
    });
    setFormError(null);
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = form.title.trim();
    if (!title) {
      setFormError('Vui lòng nhập tiêu đề / tên bằng cấp / vị trí.');
      return;
    }
    if (!form.current && form.startDate && form.endDate && form.endDate < form.startDate) {
      setFormError('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.');
      return;
    }

    const payload: ProfileEntryRequest = {
      entryType: form.entryType,
      title,
      organization: form.organization?.trim() || null,
      location: form.location?.trim() || null,
      startDate: form.startDate || null,
      endDate: form.current ? null : form.endDate || null,
      current: Boolean(form.current),
      description: form.description?.trim() || null,
      credentialUrl: form.credentialUrl?.trim() || null,
    };

    setIsSaving(true);
    setFormError(null);
    try {
      if (editingId !== null) {
        await updateProfileEntry(editingId, payload);
        onNotify('success', 'Đã cập nhật mục hồ sơ.');
      } else {
        await createProfileEntry(payload);
        onNotify('success', 'Đã thêm mục hồ sơ mới.');
      }
      setShowForm(false);
      setEditingId(null);
      await loadEntries();
    } catch (error) {
      setFormError(extractProfileErrorMessage(error, 'Không thể lưu mục hồ sơ.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (entry: ProfileEntry) => {
    if (!window.confirm(`Xóa mục "${entry.title}" khỏi hồ sơ?`)) return;
    try {
      await deleteProfileEntry(entry.id);
      onNotify('success', 'Đã xóa mục hồ sơ.');
      await loadEntries();
    } catch (error) {
      onNotify('error', extractProfileErrorMessage(error, 'Không thể xóa mục hồ sơ.'));
    }
  };

  return (
    <section className={styles.sectionCard} aria-labelledby="uc07-entries-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="uc07-entries-heading" className={styles.sectionTitle}>
            Học vấn, chứng chỉ, kinh nghiệm &amp; dự án (UC-07)
          </h2>
          <p className={styles.sectionSubtitle}>
            Khai báo chi tiết quá trình học tập, chứng chỉ chuyên môn, kinh nghiệm làm việc, dự án và thành tựu.
          </p>
        </div>
        <Button type="button" onClick={openCreate}>
          + Thêm mục mới
        </Button>
      </div>

      <div className={styles.filterRow} role="tablist" aria-label="Lọc theo loại mục hồ sơ">
        <button
          type="button"
          className={`${styles.filterChip} ${filterType === 'ALL' ? styles.filterChipActive : ''}`}
          onClick={() => setFilterType('ALL')}
        >
          Tất cả
        </button>
        {PROFILE_ENTRY_TYPE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className={`${styles.filterChip} ${filterType === opt.value ? styles.filterChipActive : ''}`}
            onClick={() => setFilterType(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {showForm && (
        <form className={styles.formGrid} onSubmit={handleSubmit}>
          {formError && <div className={`${styles.errorText} ${styles.fieldFull}`}>{formError}</div>}

          <div className={styles.field}>
            <label className={styles.label} htmlFor="entry-type">Loại mục *</label>
            <select
              id="entry-type"
              className={styles.select}
              value={form.entryType}
              onChange={(e) => setForm((p) => ({ ...p, entryType: e.target.value as ProfileEntryType }))}
            >
              {PROFILE_ENTRY_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="entry-title">Tiêu đề / Vị trí / Tên bằng *</label>
            <input
              id="entry-title"
              className={styles.input}
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Ví dụ: Cử nhân CNTT, Backend Developer..."
              maxLength={200}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="entry-org">Trường / Công ty / Tổ chức cấp</label>
            <input
              id="entry-org"
              className={styles.input}
              value={form.organization ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, organization: e.target.value }))}
              maxLength={200}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="entry-location">Địa điểm</label>
            <input
              id="entry-location"
              className={styles.input}
              value={form.location ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              maxLength={150}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="entry-start">Ngày bắt đầu</label>
            <input
              id="entry-start"
              type="date"
              className={styles.input}
              value={form.startDate ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="entry-end">Ngày kết thúc</label>
            <input
              id="entry-end"
              type="date"
              className={styles.input}
              disabled={Boolean(form.current)}
              value={form.current ? '' : form.endDate ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
            />
            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={Boolean(form.current)}
                onChange={(e) => setForm((p) => ({ ...p, current: e.target.checked, endDate: '' }))}
              />
              Đang học / Đang làm việc tại đây
            </label>
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label className={styles.label} htmlFor="entry-url">Liên kết minh chứng / chứng chỉ (tùy chọn)</label>
            <input
              id="entry-url"
              type="url"
              className={styles.input}
              value={form.credentialUrl ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, credentialUrl: e.target.value }))}
              placeholder="https://..."
              maxLength={500}
            />
          </div>

          <div className={`${styles.field} ${styles.fieldFull}`}>
            <label className={styles.label} htmlFor="entry-desc">Mô tả chi tiết</label>
            <textarea
              id="entry-desc"
              className={styles.textarea}
              value={form.description ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              maxLength={2000}
            />
          </div>

          <div className={`${styles.actionsRow} ${styles.fieldFull}`}>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'Đang lưu...' : editingId !== null ? 'Lưu cập nhật' : 'Lưu mục mới'}
            </Button>
            <Button type="button" variant="outline" onClick={handleCancel}>
              Hủy
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className={styles.emptyState}>Đang tải danh sách...</div>
      ) : entries.length === 0 ? (
        <div className={styles.emptyState}>
          Chưa có mục nào được khai báo. Nhấn <strong>&quot;+ Thêm mục mới&quot;</strong> để bắt đầu.
        </div>
      ) : (
        <div className={styles.entryList}>
          {entries.map((entry) => (
            <article key={entry.id} className={styles.entryCard}>
              <div>
                <p className={styles.entryTitle}>
                  <span className={styles.entryBadge}>{TYPE_LABELS[entry.entryType]}</span>
                  {entry.title}
                </p>
                <div className={styles.entryMeta}>
                  {entry.organization && <span>{entry.organization}</span>}
                  {entry.location && <span> • {entry.location}</span>}
                  {(entry.startDate || entry.endDate || entry.current) && (
                    <span>
                      {' • '}
                      {entry.startDate || '?'} — {entry.current ? 'Hiện tại' : entry.endDate || '?'}
                    </span>
                  )}
                </div>
                {entry.description && <p className={styles.entryDesc}>{entry.description}</p>}
                {entry.credentialUrl && (
                  <a href={entry.credentialUrl} target="_blank" rel="noreferrer" className={styles.entryMeta}>
                    Xem minh chứng ↗
                  </a>
                )}
              </div>
              <div className={styles.actionsRow}>
                <Button type="button" variant="outline" onClick={() => openEdit(entry)}>
                  Sửa
                </Button>
                <Button type="button" variant="outline" onClick={() => void handleDelete(entry)}>
                  Xóa
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
