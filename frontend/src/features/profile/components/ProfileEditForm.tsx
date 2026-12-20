import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../../../components/common/Button';
import type {
  CandidateProfile,
  RecommendationPriority,
  UpdateCandidateProfileRequest,
  WorkMode,
} from '../types/profile.types';
import {
  RECOMMENDATION_PRIORITY_OPTIONS,
  WORK_MODE_OPTIONS,
} from '../types/profile.types';
import { MAX_EXPERIENCE_YEARS } from '../utils/experienceValidation';
import {
  type ProfileFieldErrors,
  type ProfileFormValues,
  SALARY_RANGE_ERROR,
  validateProfileFormValues,
} from '../utils/profileValidation';
import styles from './ProfileEditForm.module.css';

export interface ProfileEditFormProps {
  profile: CandidateProfile | null;
  isNewProfile: boolean;
  isSaving: boolean;
  onDirtyChange: (isDirty: boolean) => void;
  onSubmit: (payload: UpdateCandidateProfileRequest) => Promise<void>;
}

type FormValues = ProfileFormValues;

function buildFormValues(profile: CandidateProfile | null): FormValues {
  if (!profile) {
    return {
      headline: '',
      yearsOfExperience: '0',
      expectedSalaryMin: '',
      expectedSalaryMax: '',
      preferredLocation: '',
      workMode: 'HYBRID',
      targetIndustry: '',
      careerGoal: '',
      recommendationPriority: 'BALANCED',
    };
  }

  return {
    headline: profile.headline ?? '',
    yearsOfExperience: String(profile.yearsOfExperience ?? 0),
    expectedSalaryMin:
      profile.expectedSalaryMin !== null && profile.expectedSalaryMin !== undefined
        ? String(profile.expectedSalaryMin)
        : '',
    expectedSalaryMax:
      profile.expectedSalaryMax !== null && profile.expectedSalaryMax !== undefined
        ? String(profile.expectedSalaryMax)
        : '',
    preferredLocation: profile.preferredLocation ?? '',
    workMode: profile.workMode ?? 'HYBRID',
    targetIndustry: profile.targetIndustry ?? '',
    careerGoal: profile.careerGoal ?? '',
    recommendationPriority: profile.recommendationPriority ?? 'BALANCED',
  };
}

function areFormValuesEqual(a: FormValues, b: FormValues): boolean {
  return (
    a.headline === b.headline &&
    a.yearsOfExperience === b.yearsOfExperience &&
    a.expectedSalaryMin === b.expectedSalaryMin &&
    a.expectedSalaryMax === b.expectedSalaryMax &&
    a.preferredLocation === b.preferredLocation &&
    a.workMode === b.workMode &&
    a.targetIndustry === b.targetIndustry &&
    (a.careerGoal ?? '') === (b.careerGoal ?? '') &&
    (a.recommendationPriority ?? 'BALANCED') === (b.recommendationPriority ?? 'BALANCED')
  );
}

export const ProfileEditForm: React.FC<ProfileEditFormProps> = ({
  profile,
  isNewProfile,
  isSaving,
  onDirtyChange,
  onSubmit,
}) => {
  const initialValues = useMemo(() => buildFormValues(profile), [profile]);
  const [values, setValues] = useState<FormValues>(initialValues);
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});

  // Sync form values when profile loads or after a successful save
  useEffect(() => {
    setValues(initialValues);
    setFieldErrors({});
  }, [initialValues]);

  const isDirty = useMemo(
    () => !areFormValuesEqual(values, initialValues),
    [values, initialValues]
  );

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const updateField = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      const clearCrossFieldSalaryError =
        key === 'expectedSalaryMin' && prev.expectedSalaryMax === SALARY_RANGE_ERROR;
      if (!prev[key] && !clearCrossFieldSalaryError) return prev;
      const next = { ...prev };
      delete next[key];
      if (clearCrossFieldSalaryError) {
        delete next.expectedSalaryMax;
      }
      return next;
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const { errors, parsed } = validateProfileFormValues(values);

    if (!parsed || Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    await onSubmit(parsed);
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form} noValidate>
      {isNewProfile && (
        <div className={styles.infoBanner} role="status">
          <strong>Chưa có hồ sơ ứng viên:</strong> Hãy điền thông tin nguyện vọng nghề nghiệp bên dưới và nhấn <em>Khởi tạo hồ sơ</em> để khởi tạo hồ sơ của bạn.
        </div>
      )}

      <div className={styles.fieldGroup}>
        <label htmlFor="profile-headline" className={styles.label}>
          Tiêu đề nghề nghiệp (Headline)
        </label>
        <input
          id="profile-headline"
          type="text"
          className={`${styles.input} ${fieldErrors.headline ? styles.inputError : ''}`}
          placeholder="Ví dụ: Fullstack Java & React Developer"
          value={values.headline}
          onChange={(e) => updateField('headline', e.target.value)}
        />
        {fieldErrors.headline && (
          <span className={styles.errorText} role="alert">
            {fieldErrors.headline}
          </span>
        )}
      </div>

      <div className={styles.rowTwoCols}>
        <div className={styles.fieldGroup}>
          <label htmlFor="profile-years" className={styles.label}>
            Tổng số năm kinh nghiệm
          </label>
          <input
            id="profile-years"
            type="number"
            inputMode="decimal"
            min="0"
            max={MAX_EXPERIENCE_YEARS}
            step="0.1"
            className={`${styles.input} ${
              fieldErrors.yearsOfExperience ? styles.inputError : ''
            }`}
            value={values.yearsOfExperience}
            onChange={(e) => updateField('yearsOfExperience', e.target.value)}
          />
          {fieldErrors.yearsOfExperience && (
            <span className={styles.errorText} role="alert">
              {fieldErrors.yearsOfExperience}
            </span>
          )}
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="profile-workmode" className={styles.label}>
            Chế độ làm việc mong muốn
          </label>
          <select
            id="profile-workmode"
            className={styles.select}
            value={values.workMode}
            onChange={(e) => updateField('workMode', e.target.value as WorkMode)}
          >
            {WORK_MODE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={styles.rowTwoCols}>
        <div className={styles.fieldGroup}>
          <label htmlFor="profile-salary-min" className={styles.label}>
            Lương kỳ vọng tối thiểu (VNĐ)
          </label>
          <input
            id="profile-salary-min"
            type="number"
            inputMode="numeric"
            min="0"
            step="500000"
            placeholder="Ví dụ: 15000000"
            className={`${styles.input} ${
              fieldErrors.expectedSalaryMin ? styles.inputError : ''
            }`}
            value={values.expectedSalaryMin}
            onChange={(e) => updateField('expectedSalaryMin', e.target.value)}
          />
          {fieldErrors.expectedSalaryMin && (
            <span className={styles.errorText} role="alert">
              {fieldErrors.expectedSalaryMin}
            </span>
          )}
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="profile-salary-max" className={styles.label}>
            Lương kỳ vọng tối đa (VNĐ)
          </label>
          <input
            id="profile-salary-max"
            type="number"
            inputMode="numeric"
            min="0"
            step="500000"
            placeholder="Ví dụ: 25000000"
            className={`${styles.input} ${
              fieldErrors.expectedSalaryMax ? styles.inputError : ''
            }`}
            value={values.expectedSalaryMax}
            onChange={(e) => updateField('expectedSalaryMax', e.target.value)}
          />
          {fieldErrors.expectedSalaryMax && (
            <span className={styles.errorText} role="alert">
              {fieldErrors.expectedSalaryMax}
            </span>
          )}
        </div>
      </div>

      <div className={styles.rowTwoCols}>
        <div className={styles.fieldGroup}>
          <label htmlFor="profile-location" className={styles.label}>
            Địa điểm làm việc ưu tiên
          </label>
          <input
            id="profile-location"
            type="text"
            className={`${styles.input} ${
              fieldErrors.preferredLocation ? styles.inputError : ''
            }`}
            placeholder="Ví dụ: Hồ Chí Minh, Hà Nội, Đà Nẵng"
            value={values.preferredLocation}
            onChange={(e) => updateField('preferredLocation', e.target.value)}
          />
          {fieldErrors.preferredLocation && (
            <span className={styles.errorText} role="alert">
              {fieldErrors.preferredLocation}
            </span>
          )}
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="profile-industry" className={styles.label}>
            Ngành nghề mục tiêu
          </label>
          <input
            id="profile-industry"
            type="text"
            className={`${styles.input} ${
              fieldErrors.targetIndustry ? styles.inputError : ''
            }`}
            placeholder="Ví dụ: Công nghệ thông tin"
            value={values.targetIndustry}
            onChange={(e) => updateField('targetIndustry', e.target.value)}
          />
          {fieldErrors.targetIndustry && (
            <span className={styles.errorText} role="alert">
              {fieldErrors.targetIndustry}
            </span>
          )}
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="profile-priority" className={styles.label}>
            Ưu tiên gợi ý nghề nghiệp (UC-11)
          </label>
          <select
            id="profile-priority"
            className={styles.input}
            value={values.recommendationPriority ?? 'BALANCED'}
            onChange={(e) =>
              updateField('recommendationPriority', e.target.value as RecommendationPriority)
            }
          >
            {RECOMMENDATION_PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="profile-career-goal" className={styles.label}>
            Mục tiêu &amp; nguyện vọng nghề nghiệp
          </label>
          <input
            id="profile-career-goal"
            type="text"
            className={`${styles.input} ${
              fieldErrors.careerGoal ? styles.inputError : ''
            }`}
            placeholder="Ví dụ: Trở thành Backend Tech Lead trong 3 năm tới"
            value={values.careerGoal ?? ''}
            onChange={(e) => updateField('careerGoal', e.target.value)}
          />
          {fieldErrors.careerGoal && (
            <span className={styles.errorText} role="alert">
              {fieldErrors.careerGoal}
            </span>
          )}
        </div>
      </div>

      <div className={styles.actions}>
        {isDirty && (
          <span className={styles.dirtyHint}>Bạn có thay đổi chưa lưu</span>
        )}
        <div className={styles.actionButtons}>
          {isDirty && (
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => {
                setValues(initialValues);
                setFieldErrors({});
              }}
            >
              Hoàn tác
            </Button>
          )}
          <Button
            type="submit"
            variant="primary"
            isLoading={isSaving}
            disabled={!isDirty && !isNewProfile}
          >
            {isNewProfile ? 'Khởi tạo hồ sơ' : 'Lưu thay đổi'}
          </Button>
        </div>
      </div>
    </form>
  );
};
