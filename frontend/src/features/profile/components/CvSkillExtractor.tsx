import React, { useState } from 'react';
import { Button } from '../../../components/common/Button';
import {
  confirmExtractedSkills,
  extractProfileErrorMessage,
  extractSkillsFromCvFile,
  extractSkillsFromCvText,
} from '../services/profileService';
import type {
  CvExtractionResponse,
  ProficiencyLevel,
} from '../types/profile.types';
import { PROFICIENCY_LEVEL_OPTIONS } from '../types/profile.types';
import styles from './ProfileExtras.module.css';

interface CvSkillExtractorProps {
  onSkillsSaved: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

interface ReviewRow {
  skillId: number;
  skillName: string;
  categoryName: string | null;
  matchedText: string;
  alreadyAdded: boolean;
  selected: boolean;
  proficiencyLevel: ProficiencyLevel;
  yearsExperience: string;
}

export const CvSkillExtractor: React.FC<CvSkillExtractorProps> = ({
  onSkillsSaved,
  onNotify,
}) => {
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvText, setCvText] = useState<string>('');
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const [result, setResult] = useState<CvExtractionResponse | null>(null);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const applyExtraction = (data: CvExtractionResponse) => {
    setResult(data);
    setRows(
      data.matchedSkills.map((item) => ({
        skillId: item.skillId,
        skillName: item.skillName,
        categoryName: item.categoryName,
        matchedText: item.matchedText,
        alreadyAdded: item.alreadyAdded,
        selected: !item.alreadyAdded,
        proficiencyLevel: item.suggestedProficiency,
        yearsExperience: '1',
      }))
    );
  };

  const handleExtractFile = async () => {
    if (!cvFile) {
      setError('Vui lòng chọn tệp CV (.pdf, .docx hoặc .txt) trước khi trích xuất.');
      return;
    }
    setIsExtracting(true);
    setError(null);
    try {
      const data = await extractSkillsFromCvFile(cvFile);
      applyExtraction(data);
      onNotify('info', `Đã nhận diện ${data.matchedSkills.length} kỹ năng chuẩn hóa. Vui lòng rà soát trước khi lưu.`);
    } catch (err) {
      setError(extractProfileErrorMessage(err, 'Không thể trích xuất kỹ năng từ tệp CV.'));
    } finally {
      setIsExtracting(false);
    }
  };

  const handleExtractText = async () => {
    if (!cvText.trim()) {
      setError('Vui lòng dán nội dung CV trước khi trích xuất.');
      return;
    }
    setIsExtracting(true);
    setError(null);
    try {
      const data = await extractSkillsFromCvText(cvText);
      applyExtraction(data);
      onNotify('info', `Đã nhận diện ${data.matchedSkills.length} kỹ năng chuẩn hóa. Vui lòng rà soát trước khi lưu.`);
    } catch (err) {
      setError(extractProfileErrorMessage(err, 'Không thể trích xuất kỹ năng từ nội dung đã dán.'));
    } finally {
      setIsExtracting(false);
    }
  };

  const handleConfirm = async () => {
    const selectedRows = rows.filter((r) => r.selected);
    if (selectedRows.length === 0) {
      setError('Vui lòng chọn ít nhất một kỹ năng để lưu vào hồ sơ.');
      return;
    }
    setIsConfirming(true);
    setError(null);
    try {
      const res = await confirmExtractedSkills(
        selectedRows.map((r) => ({
          skillId: r.skillId,
          proficiencyLevel: r.proficiencyLevel,
          yearsExperience: Math.max(0, Number(r.yearsExperience) || 0),
        }))
      );
      await onSkillsSaved();
      onNotify(
        'success',
        `Đã lưu kỹ năng xác nhận: thêm mới ${res.addedCount}, cập nhật ${res.updatedCount}.`
      );
      setResult(null);
      setRows([]);
    } catch (err) {
      setError(extractProfileErrorMessage(err, 'Không thể lưu các kỹ năng đã chọn.'));
    } finally {
      setIsConfirming(false);
    }
  };

  const handleDiscard = () => {
    setResult(null);
    setRows([]);
    setError(null);
    onNotify('info', 'Đã hủy kết quả trích xuất; hồ sơ kỹ năng không thay đổi.');
  };

  return (
    <section className={styles.sectionCard} aria-labelledby="uc10-cv-extract-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="uc10-cv-extract-heading" className={styles.sectionTitle}>
            Trích xuất kỹ năng từ CV (UC-10)
          </h2>
          <p className={styles.sectionSubtitle}>
            Tải tệp CV tạm thời (.pdf, .docx, .txt tối đa 5 MB) hoặc dán nội dung văn bản để nhận diện kỹ năng và xác nhận trước khi lưu.
          </p>
        </div>
      </div>

      <div className={styles.privacyBanner}>
        <strong>Quyền riêng tư (không lưu trữ CV):</strong> Tệp CV chỉ được đọc tạm thời trong bộ nhớ để đối chiếu danh mục kỹ năng chuẩn và <strong>không được lưu lại trên hệ thống</strong>. Không có dữ liệu nào thay đổi cho đến khi bạn bấm xác nhận lưu.
      </div>

      {error && <div className={styles.errorText}>{error}</div>}

      <div className={styles.extractGrid}>
        <div className={styles.fileDrop}>
          <label className={styles.label} htmlFor="cv-extract-file">
            Cách 1: Chọn tệp CV (.pdf, .docx, .txt)
          </label>
          <input
            id="cv-extract-file"
            type="file"
            accept=".pdf,.docx,.txt"
            onChange={(e) => setCvFile(e.target.files?.[0] ?? null)}
          />
          <Button type="button" onClick={() => void handleExtractFile()} disabled={isExtracting || !cvFile}>
            {isExtracting ? 'Đang phân tích...' : 'Trích xuất từ tệp'}
          </Button>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="cv-extract-text">
            Cách 2: Dán nội dung văn bản CV
          </label>
          <textarea
            id="cv-extract-text"
            className={styles.textarea}
            placeholder="Dán phần kỹ năng, kinh nghiệm hoặc mô tả dự án từ CV của bạn..."
            value={cvText}
            onChange={(e) => setCvText(e.target.value)}
          />
          <Button type="button" variant="outline" onClick={() => void handleExtractText()} disabled={isExtracting || !cvText.trim()}>
            {isExtracting ? 'Đang phân tích...' : 'Trích xuất từ văn bản'}
          </Button>
        </div>
      </div>

      {result && (
        <div>
          <p className={styles.sectionSubtitle}>
            Nguồn: <strong>{result.sourceType === 'FILE' ? result.fileName : 'Văn bản dán'}</strong> ({result.extractedCharCount.toLocaleString('vi-VN')} ký tự) — khớp <strong>{result.matchedSkills.length}</strong> kỹ năng chuẩn.
          </p>

          {rows.length === 0 ? (
            <div className={styles.emptyState}>
              Chưa tìm thấy kỹ năng khớp danh mục chuẩn. Bạn có thể bổ sung thủ công ở mục Kỹ năng cá nhân.
            </div>
          ) : (
            <table className={styles.suggestionTable}>
              <thead>
                <tr>
                  <th>Chọn</th>
                  <th>Kỹ năng chuẩn</th>
                  <th>Nhóm</th>
                  <th>Trạng thái</th>
                  <th>Mức thành thạo</th>
                  <th>Số năm</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={row.skillId}>
                    <td>
                      <input
                        type="checkbox"
                        checked={row.selected}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, selected: e.target.checked } : r))
                          )
                        }
                      />
                    </td>
                    <td>
                      <strong>{row.skillName}</strong>
                    </td>
                    <td>{row.categoryName ?? '—'}</td>
                    <td>{row.alreadyAdded ? 'Đã có trong hồ sơ' : 'Mới'}</td>
                    <td>
                      <select
                        className={styles.select}
                        value={row.proficiencyLevel}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, proficiencyLevel: e.target.value as ProficiencyLevel } : r
                            )
                          )
                        }
                      >
                        {PROFICIENCY_LEVEL_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.shortLabel}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        max={999.9}
                        step={0.5}
                        className={styles.input}
                        style={{ width: '80px' }}
                        value={row.yearsExperience}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, yearsExperience: e.target.value } : r))
                          )
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {result.unmatchedTerms.length > 0 && (
            <div style={{ marginBottom: '1rem' }}>
              <span className={styles.label}>Từ khóa phát hiện nhưng chưa có trong danh mục chuẩn (tự chọn thủ công nếu cần):</span>
              <div className={styles.unmatchedList}>
                {result.unmatchedTerms.map((term) => (
                  <span key={term} className={styles.unmatchedChip}>{term}</span>
                ))}
              </div>
            </div>
          )}

          <div className={styles.actionsRow}>
            <Button type="button" onClick={() => void handleConfirm()} disabled={isConfirming || rows.length === 0}>
              {isConfirming ? 'Đang lưu...' : 'Xác nhận lưu kỹ năng đã chọn'}
            </Button>
            <Button type="button" variant="outline" onClick={handleDiscard}>
              Từ chối / Hủy kết quả
            </Button>
          </div>
        </div>
      )}
    </section>
  );
};
