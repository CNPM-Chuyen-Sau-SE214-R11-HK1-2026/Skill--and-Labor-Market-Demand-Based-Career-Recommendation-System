import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../../components/common/Button';
import {
  extractProfileErrorMessage,
  getOccupationIndustries,
  isRequestAbortedError,
} from '../services/profileService';
import {
  getCachedVnProvinces,
  getCachedVnProvinceWards,
  loadVnProvinces,
  loadVnProvinceWards,
} from '../services/vnAdminUnitsService';
import type {
  CandidateProfile,
  ExperiencePresetValue,
  IndustryOccupationsGroup,
  PreferredWard,
  SalaryCurrency,
  SalaryPeriod,
  RecommendationPriority,
  UpdateCandidateProfileRequest,
  VnAdminProvince,
  VnAdminWard,
  WorkMode,
} from '../types/profile.types';
import {
  EXPERIENCE_PRESET_OPTIONS,
  SALARY_CURRENCY_OPTIONS,
  SALARY_PERIOD_OPTIONS,
  RECOMMENDATION_PRIORITY_OPTIONS,
  WORK_MODE_OPTIONS,
} from '../types/profile.types';
import { MAX_EXPERIENCE_YEARS } from '../utils/experienceValidation';
import {
  areNormalizedProfileFormsEqual,
  convertSalaryForPeriodChange,
  createSalaryOrigin,
  createSalaryOriginState,
  CUSTOM_EXPERIENCE_MIN,
  formatSalaryDisplay,
  getSalaryStep,
  MAX_PREFERRED_WARDS,
  MAX_TARGET_OCCUPATIONS,
  parseSalaryDisplay,
  type ProfileFieldErrors,
  type ProfileFormValues,
  resetSalaryForCurrencyChange,
  resolveExperienceSelection,
  SALARY_RANGE_ERROR,
  type SalaryOriginState,
  stepSalaryValue,
  validateProfileFormValues,
} from '../utils/profileValidation';
import {
  type ComboboxOption,
  MultiSelectCombobox,
  SingleSelectCombobox,
} from './ProfileCombobox';
import styles from './ProfileEditForm.module.css';

export interface ProfileEditFormProps {
  profile: CandidateProfile | null;
  isNewProfile: boolean;
  isSaving: boolean;
  onDirtyChange: (isDirty: boolean) => void;
  onSubmit: (payload: UpdateCandidateProfileRequest) => Promise<void>;
}

type FormValues = ProfileFormValues;

interface PendingProvinceSwitch {
  code: string;
  name: string;
}

function buildFormValues(profile: CandidateProfile | null): FormValues {
  if (!profile) {
    return {
      headline: '',
      yearsOfExperience: '0',
      expectedSalaryMin: '',
      expectedSalaryMax: '',
      salaryCurrency: 'VND',
      salaryPeriod: 'MONTH',
      preferredLocation: '',
      preferredProvinceCode: '',
      preferredWards: [],
      workMode: 'HYBRID',
      targetIndustry: '',
      targetOccupationIds: [],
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
    salaryCurrency: profile.salaryCurrency ?? 'VND',
    salaryPeriod: profile.salaryPeriod ?? 'MONTH',
    preferredLocation: profile.preferredLocation ?? '',
    preferredProvinceCode: profile.preferredProvinceCode ?? '',
    preferredWards: Array.isArray(profile.preferredWards) ? profile.preferredWards : [],
    workMode: profile.workMode ?? 'HYBRID',
    targetIndustry: profile.targetIndustry ?? '',
    targetOccupationIds: Array.isArray(profile.targetOccupationIds)
      ? profile.targetOccupationIds
      : [],
    careerGoal: profile.careerGoal ?? '',
    recommendationPriority: profile.recommendationPriority ?? 'BALANCED',
  };
}

function formatStepAmountLabel(step: number, currency: SalaryCurrency): string {
  const formatted = formatSalaryDisplay(String(step), currency);
  return currency === 'USD' ? `$${formatted}` : `${formatted} VNĐ`;
}

function countSignificantCharsBeforeCaret(text: string, caret: number, currency: SalaryCurrency): number {
  const decimalSep = currency === 'USD' ? '.' : ',';
  let count = 0;
  for (let i = 0; i < Math.min(caret, text.length); i += 1) {
    const ch = text[i];
    if ((ch >= '0' && ch <= '9') || ch === decimalSep) {
      count += 1;
    }
  }
  return count;
}

function findCaretPositionForSignificantCount(
  formatted: string,
  targetCount: number,
  currency: SalaryCurrency
): number {
  if (targetCount <= 0) return 0;
  const decimalSep = currency === 'USD' ? '.' : ',';
  let seen = 0;
  for (let i = 0; i < formatted.length; i += 1) {
    const ch = formatted[i];
    if ((ch >= '0' && ch <= '9') || ch === decimalSep) {
      seen += 1;
      if (seen === targetCount) {
        return i + 1;
      }
    }
  }
  return formatted.length;
}

export const ProfileEditForm: React.FC<ProfileEditFormProps> = ({
  profile,
  isNewProfile,
  isSaving,
  onDirtyChange,
  onSubmit,
}) => {
  const initialValues = useMemo(() => buildFormValues(profile), [profile]);
  const initialExperience = useMemo(
    () => resolveExperienceSelection(initialValues.yearsOfExperience),
    [initialValues.yearsOfExperience]
  );

  const [values, setValues] = useState<FormValues>(initialValues);
  const [experiencePreset, setExperiencePreset] = useState<ExperiencePresetValue>(
    initialExperience.preset
  );
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});
  const [pendingProvinceSwitch, setPendingProvinceSwitch] =
    useState<PendingProvinceSwitch | null>(null);
  const [salaryNotice, setSalaryNotice] = useState<string | null>(null);
  const [editingSalaryField, setEditingSalaryField] = useState<
    'expectedSalaryMin' | 'expectedSalaryMax' | null
  >(null);
  const salaryOriginsRef = useRef<SalaryOriginState>(
    createSalaryOriginState(
      initialValues.expectedSalaryMin,
      initialValues.expectedSalaryMax,
      initialValues.salaryPeriod ?? 'MONTH'
    )
  );

  // Lazy-loaded Vietnam administrative units from /api/v1/locations/*
  const [provinces, setProvinces] = useState<VnAdminProvince[]>(
    () => getCachedVnProvinces() ?? []
  );
  const [isProvincesLoading, setIsProvincesLoading] = useState<boolean>(
    () => getCachedVnProvinces() === null
  );
  const [provincesError, setProvincesError] = useState<string | null>(null);

  const [wards, setWards] = useState<VnAdminWard[]>(() => {
    const code = (initialValues.preferredProvinceCode ?? '').trim();
    return code ? (getCachedVnProvinceWards(code) ?? []) : [];
  });
  const [isWardsLoading, setIsWardsLoading] = useState<boolean>(false);
  const [wardsError, setWardsError] = useState<string | null>(null);

  // Industries & occupations from GET /api/v1/occupations/industries
  const [industries, setIndustries] = useState<IndustryOccupationsGroup[]>([]);
  const [isIndustriesLoading, setIsIndustriesLoading] = useState<boolean>(true);
  const [industriesError, setIndustriesError] = useState<string | null>(null);

  const salaryMinInputRef = useRef<HTMLInputElement>(null);
  const salaryMaxInputRef = useRef<HTMLInputElement>(null);
  const activeProvinceCodeRef = useRef<string>('');

  const fetchProvinces = useCallback(() => {
    setIsProvincesLoading(true);
    setProvincesError(null);
    void loadVnProvinces()
      .then((data) => {
        setProvinces(data);
      })
      .catch((err: unknown) => {
        setProvincesError(
          extractProfileErrorMessage(err, 'Không thể tải danh mục tỉnh/thành phố.')
        );
      })
      .finally(() => {
        setIsProvincesLoading(false);
      });
  }, []);

  const fetchWards = useCallback((provinceCode: string) => {
    const trimmedCode = provinceCode.trim();
    activeProvinceCodeRef.current = trimmedCode;
    if (!trimmedCode) {
      setWards([]);
      setWardsError(null);
      setIsWardsLoading(false);
      return;
    }

    const cached = getCachedVnProvinceWards(trimmedCode);
    if (cached) {
      setWards(cached);
      setWardsError(null);
      setIsWardsLoading(false);
      return;
    }

    setWards([]);
    setIsWardsLoading(true);
    setWardsError(null);
    void loadVnProvinceWards(trimmedCode)
      .then((data) => {
        if (activeProvinceCodeRef.current === trimmedCode) {
          setWards(data);
        }
      })
      .catch((err: unknown) => {
        if (activeProvinceCodeRef.current === trimmedCode) {
          setWardsError(
            extractProfileErrorMessage(err, 'Không thể tải danh mục phường/xã.')
          );
        }
      })
      .finally(() => {
        if (activeProvinceCodeRef.current === trimmedCode) {
          setIsWardsLoading(false);
        }
      });
  }, []);

  const fetchIndustries = useCallback((signal?: AbortSignal) => {
    setIsIndustriesLoading(true);
    setIndustriesError(null);
    void getOccupationIndustries(signal)
      .then((data) => {
        if (!signal?.aborted) {
          setIndustries(data);
        }
      })
      .catch((err: unknown) => {
        if (!signal?.aborted && !isRequestAbortedError(err)) {
          setIndustriesError(
            extractProfileErrorMessage(err, 'Không thể tải danh mục ngành nghề.')
          );
        }
      })
      .finally(() => {
        if (!signal?.aborted) {
          setIsIndustriesLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    if (getCachedVnProvinces() === null) {
      fetchProvinces();
    }
  }, [fetchProvinces]);

  useEffect(() => {
    const code = (values.preferredProvinceCode ?? '').trim();
    fetchWards(code);
  }, [values.preferredProvinceCode, fetchWards]);

  useEffect(() => {
    const controller = new AbortController();
    fetchIndustries(controller.signal);
    return () => controller.abort();
  }, [fetchIndustries]);

  // Sync form values when profile loads or after a successful save
  useEffect(() => {
    setValues(initialValues);
    setExperiencePreset(initialExperience.preset);
    setFieldErrors({});
    setPendingProvinceSwitch(null);
    setSalaryNotice(null);
    salaryOriginsRef.current = createSalaryOriginState(
      initialValues.expectedSalaryMin,
      initialValues.expectedSalaryMax,
      initialValues.salaryPeriod ?? 'MONTH'
    );
  }, [initialValues, initialExperience.preset]);

  const isDirty = useMemo(
    () => !areNormalizedProfileFormsEqual(values, initialValues),
    [values, initialValues]
  );

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const salaryCurrency: SalaryCurrency = values.salaryCurrency ?? 'VND';
  const salaryPeriod: SalaryPeriod = values.salaryPeriod ?? 'MONTH';
  const salaryStep = getSalaryStep(salaryCurrency, salaryPeriod);
  const salaryStepLabel = formatStepAmountLabel(salaryStep, salaryCurrency);

  const selectedProvince = useMemo(() => {
    const code = (values.preferredProvinceCode ?? '').trim();
    if (!code) return null;
    return provinces.find((item) => item.code === code) ?? null;
  }, [provinces, values.preferredProvinceCode]);

  const provinceOptions = useMemo<ComboboxOption[]>(
    () =>
      provinces.map((province) => ({
        value: province.code,
        label: province.name,
      })),
    [provinces]
  );

  const wardOptions = useMemo<ComboboxOption[]>(() => {
    if (!selectedProvince) return [];
    return wards.map((ward) => ({
      value: ward.code,
      label: ward.name,
    }));
  }, [selectedProvince, wards]);

  const selectedWardChips = useMemo(
    () =>
      (values.preferredWards ?? []).map((ward) => ({
        value: ward.code,
        label: ward.name,
      })),
    [values.preferredWards]
  );

  const matchedIndustryGroup = useMemo(() => {
    const current = values.targetIndustry.trim().toLowerCase();
    if (!current) return null;
    return (
      industries.find((group) => group.industry.trim().toLowerCase() === current) ?? null
    );
  }, [industries, values.targetIndustry]);

  const industryOptions = useMemo<ComboboxOption[]>(
    () =>
      industries.map((group) => ({
        value: group.industry,
        label: group.industry,
        subtitle: `${group.occupations.length} nghề nghiệp`,
      })),
    [industries]
  );

  const occupationOptions = useMemo<ComboboxOption[]>(() => {
    if (!matchedIndustryGroup) return [];
    return matchedIndustryGroup.occupations.map((occ) => ({
      value: String(occ.id),
      label: occ.title,
      subtitle: occ.groupName ?? undefined,
    }));
  }, [matchedIndustryGroup]);

  const occupationTitleMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const group of industries) {
      for (const occ of group.occupations) {
        map.set(occ.id, occ.title);
      }
    }
    return map;
  }, [industries]);

  const selectedOccupationChips = useMemo(
    () =>
      (values.targetOccupationIds ?? []).map((id) => ({
        value: String(id),
        label: occupationTitleMap.get(id) ?? `Nghề #${id}`,
      })),
    [values.targetOccupationIds, occupationTitleMap]
  );

  const experienceOptions = useMemo<ComboboxOption[]>(
    () =>
      EXPERIENCE_PRESET_OPTIONS.map((opt) => ({
        value: opt.value,
        label: opt.label,
      })),
    []
  );

  const clearFieldError = (...keys: Array<keyof ProfileFormValues>) => {
    setFieldErrors((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const key of keys) {
        if (next[key]) {
          delete next[key];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  };

  const updateField = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (key === 'expectedSalaryMin' && fieldErrors.expectedSalaryMax === SALARY_RANGE_ERROR) {
      clearFieldError('expectedSalaryMin', 'expectedSalaryMax');
    } else {
      clearFieldError(key);
    }
  };

  const handleExperiencePresetChange = (nextPresetValue: string) => {
    if (!nextPresetValue) return;
    const preset = nextPresetValue as ExperiencePresetValue;
    setExperiencePreset(preset);
    clearFieldError('yearsOfExperience');

    if (preset === 'CUSTOM') {
      const currentNum = Number(values.yearsOfExperience);
      const isAlreadyValidCustom =
        values.yearsOfExperience.trim() !== '' &&
        Number.isInteger(currentNum) &&
        currentNum >= CUSTOM_EXPERIENCE_MIN;
      if (!isAlreadyValidCustom) {
        updateField('yearsOfExperience', '');
      }
      return;
    }

    updateField('yearsOfExperience', preset);
  };

  const updateSalaryOrigin = (
    field: 'expectedSalaryMin' | 'expectedSalaryMax',
    canonical: string,
    period: SalaryPeriod
  ) => {
    const key = field === 'expectedSalaryMin' ? 'min' : 'max';
    salaryOriginsRef.current = {
      ...salaryOriginsRef.current,
      [key]: createSalaryOrigin(canonical, period),
    };
  };

  const handleSalaryInputChange = (
    field: 'expectedSalaryMin' | 'expectedSalaryMax',
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const rawDisplay = event.target.value;
    const caret = event.target.selectionStart ?? rawDisplay.length;
    const sigCount = countSignificantCharsBeforeCaret(rawDisplay, caret, salaryCurrency);
    const canonical = parseSalaryDisplay(rawDisplay, salaryCurrency);
    updateField(field, canonical);
    updateSalaryOrigin(field, canonical, salaryPeriod);
    setSalaryNotice(null);

    const formatted = formatSalaryDisplay(canonical, salaryCurrency, {
      preserveTrailingDecimal: true,
    });
    const targetRef = field === 'expectedSalaryMin' ? salaryMinInputRef : salaryMaxInputRef;
    requestAnimationFrame(() => {
      const el = targetRef.current;
      if (el && document.activeElement === el) {
        const nextCaret = findCaretPositionForSignificantCount(formatted, sigCount, salaryCurrency);
        el.setSelectionRange(nextCaret, nextCaret);
      }
    });
  };

  const handleSalaryStep = (
    field: 'expectedSalaryMin' | 'expectedSalaryMax',
    direction: 1 | -1
  ) => {
    const nextCanonical = stepSalaryValue(values[field], direction, salaryCurrency, salaryPeriod);
    updateField(field, nextCanonical);
    updateSalaryOrigin(field, nextCanonical, salaryPeriod);
    setSalaryNotice(null);
  };

  const handleSalaryCurrencyChange = (nextCurrency: SalaryCurrency) => {
    if (nextCurrency === salaryCurrency) return;
    const result = resetSalaryForCurrencyChange(
      values.expectedSalaryMin,
      values.expectedSalaryMax,
      salaryCurrency,
      nextCurrency
    );
    salaryOriginsRef.current = createSalaryOriginState(
      result.expectedSalaryMin,
      result.expectedSalaryMax,
      salaryPeriod
    );
    setValues((prev) => ({
      ...prev,
      salaryCurrency: nextCurrency,
      expectedSalaryMin: result.expectedSalaryMin,
      expectedSalaryMax: result.expectedSalaryMax,
    }));
    clearFieldError('salaryCurrency', 'expectedSalaryMin', 'expectedSalaryMax');
    setSalaryNotice(
      result.cleared
        ? 'Đã xóa mức lương vì đổi đơn vị tiền, vui lòng nhập lại'
        : null
    );
  };

  const handleSalaryPeriodChange = (nextPeriod: SalaryPeriod) => {
    if (nextPeriod === salaryPeriod) return;
    const result = convertSalaryForPeriodChange(
      values.expectedSalaryMin,
      values.expectedSalaryMax,
      salaryPeriod,
      nextPeriod,
      salaryOriginsRef.current
    );
    setValues((prev) => ({
      ...prev,
      salaryPeriod: nextPeriod,
      expectedSalaryMin: result.expectedSalaryMin,
      expectedSalaryMax: result.expectedSalaryMax,
    }));
    clearFieldError('salaryPeriod', 'expectedSalaryMin', 'expectedSalaryMax');
    setSalaryNotice(
      result.converted
        ? nextPeriod === 'YEAR'
          ? 'Đã quy đổi sang lương theo năm'
          : 'Đã quy đổi sang lương theo tháng'
        : null
    );
  };

  const handleFormKeyDown = (event: React.KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter') return;
    const target = event.target;
    if (target instanceof HTMLButtonElement && target.type === 'submit') {
      return;
    }
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
      event.preventDefault();
    }
  };

  const applyProvinceChange = (nextCode: string, nextName: string) => {
    setValues((prev) => ({
      ...prev,
      preferredProvinceCode: nextCode,
      preferredLocation: nextName,
      preferredWards: [],
    }));
    setPendingProvinceSwitch(null);
    clearFieldError('preferredProvinceCode', 'preferredLocation', 'preferredWards');
  };

  const handleProvinceSelection = (nextCode: string, option: ComboboxOption | null) => {
    const currentCode = (values.preferredProvinceCode ?? '').trim();
    const nextName = option?.label ?? '';
    if (nextCode === currentCode && (nextCode !== '' || values.preferredLocation.trim() === '')) {
      return;
    }

    const existingWards = values.preferredWards ?? [];
    if (existingWards.length > 0) {
      setPendingProvinceSwitch({ code: nextCode, name: nextName });
      return;
    }

    applyProvinceChange(nextCode, nextName);
  };

  const handleToggleWard = (option: ComboboxOption) => {
    setValues((prev) => {
      const current: PreferredWard[] = prev.preferredWards ?? [];
      const exists = current.some((ward) => ward.code === option.value);
      const next = exists
        ? current.filter((ward) => ward.code !== option.value)
        : current.length < MAX_PREFERRED_WARDS
          ? [...current, { code: option.value, name: option.label }]
          : current;
      return { ...prev, preferredWards: next };
    });
    clearFieldError('preferredWards');
  };

  const handleRemoveWard = (wardCode: string) => {
    setValues((prev) => ({
      ...prev,
      preferredWards: (prev.preferredWards ?? []).filter((ward) => ward.code !== wardCode),
    }));
    clearFieldError('preferredWards');
  };

  const handleIndustrySelection = (nextIndustry: string) => {
    const nextGroup = industries.find(
      (group) => group.industry.trim().toLowerCase() === nextIndustry.trim().toLowerCase()
    );
    const allowedIds = new Set(nextGroup?.occupations.map((occ) => occ.id) ?? []);

    setValues((prev) => ({
      ...prev,
      targetIndustry: nextIndustry,
      targetOccupationIds: nextIndustry
        ? (prev.targetOccupationIds ?? []).filter((id) => allowedIds.has(id))
        : [],
    }));
    clearFieldError('targetIndustry', 'targetOccupationIds');
  };

  const handleToggleOccupation = (option: ComboboxOption) => {
    const numericId = Number(option.value);
    if (!Number.isInteger(numericId) || numericId <= 0) return;

    setValues((prev) => {
      const current = prev.targetOccupationIds ?? [];
      const exists = current.includes(numericId);
      const next = exists
        ? current.filter((id) => id !== numericId)
        : current.length < MAX_TARGET_OCCUPATIONS
          ? [...current, numericId]
          : current;
      return { ...prev, targetOccupationIds: next };
    });
    clearFieldError('targetOccupationIds');
  };

  const handleRemoveOccupation = (rawId: string) => {
    const numericId = Number(rawId);
    setValues((prev) => ({
      ...prev,
      targetOccupationIds: (prev.targetOccupationIds ?? []).filter((id) => id !== numericId),
    }));
    clearFieldError('targetOccupationIds');
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const { errors, parsed } = validateProfileFormValues(values, {
      requireCustomExperienceInteger: experiencePreset === 'CUSTOM',
      preservedLegacyYears: initialExperience.isLegacyFractional
        ? initialValues.yearsOfExperience
        : null,
    });

    if (!parsed || Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setPendingProvinceSwitch(null);
    setSalaryNotice(null);
    await onSubmit(parsed);
  };

  const hasLegacyLocationOnly =
    !(values.preferredProvinceCode ?? '').trim() && Boolean(values.preferredLocation.trim());

  const isLegacyExperiencePreserved =
    experiencePreset === 'CUSTOM' &&
    initialExperience.isLegacyFractional &&
    values.yearsOfExperience.trim() === initialValues.yearsOfExperience.trim();

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={handleFormKeyDown}
      className={styles.form}
      noValidate
    >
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
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
            }
          }}
        />
        {fieldErrors.headline && (
          <span className={styles.errorText} role="alert">
            {fieldErrors.headline}
          </span>
        )}
      </div>

      <div className={styles.rowTwoCols}>
        <div className={styles.fieldGroup}>
          <SingleSelectCombobox
            id="profile-years-preset"
            label="Tổng số năm kinh nghiệm"
            options={experienceOptions}
            value={experiencePreset}
            searchable={false}
            clearable={false}
            placeholder="Chọn số năm kinh nghiệm"
            listboxLabel="Danh sách mức năm kinh nghiệm"
            errorText={experiencePreset !== 'CUSTOM' ? fieldErrors.yearsOfExperience : undefined}
            onChange={handleExperiencePresetChange}
          />
          {experiencePreset === 'CUSTOM' && (
            <div className={styles.customYearsWrap}>
              <label htmlFor="profile-years-custom" className={styles.helperText}>
                {isLegacyExperiencePreserved
                  ? `Đang giữ giá trị từ hồ sơ trước (${values.yearsOfExperience} năm). Bạn có thể giữ nguyên hoặc chọn mốc chuẩn ở trên.`
                  : 'Nhập số năm kinh nghiệm (số nguyên từ 6 trở lên)'}
              </label>
              <input
                id="profile-years-custom"
                type="number"
                inputMode="numeric"
                min={isLegacyExperiencePreserved ? 0 : CUSTOM_EXPERIENCE_MIN}
                max={Math.floor(MAX_EXPERIENCE_YEARS)}
                step={isLegacyExperiencePreserved ? '0.1' : '1'}
                placeholder="Ví dụ: 6, 8, 10"
                className={`${styles.input} ${
                  fieldErrors.yearsOfExperience ? styles.inputError : ''
                }`}
                value={values.yearsOfExperience}
                onChange={(e) => updateField('yearsOfExperience', e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                  }
                }}
              />
              {fieldErrors.yearsOfExperience && (
                <span className={styles.errorText} role="alert">
                  {fieldErrors.yearsOfExperience}
                </span>
              )}
            </div>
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

      {/* Salary Expectation Section */}
      <section className={styles.sectionBlock} aria-labelledby="salary-section-title">
        <div className={styles.sectionHeader}>
          <h3 id="salary-section-title" className={styles.sectionTitle}>
            Mức lương kỳ vọng
          </h3>
          <div className={styles.segmentedControls}>
            <div
              className={styles.segmentedGroup}
              role="radiogroup"
              aria-label="Đơn vị tiền tệ"
            >
              {SALARY_CURRENCY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={salaryCurrency === opt.value}
                  className={`${styles.segmentedBtn} ${
                    salaryCurrency === opt.value ? styles.segmentedBtnActive : ''
                  }`}
                  onClick={() => handleSalaryCurrencyChange(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div
              className={styles.segmentedGroup}
              role="radiogroup"
              aria-label="Kỳ tính lương"
            >
              {SALARY_PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={salaryPeriod === opt.value}
                  className={`${styles.segmentedBtn} ${
                    salaryPeriod === opt.value ? styles.segmentedBtnActive : ''
                  }`}
                  onClick={() => handleSalaryPeriodChange(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={styles.rowTwoCols}>
          <div className={styles.fieldGroup}>
            <label htmlFor="profile-salary-min" className={styles.label}>
              Tối thiểu ({salaryCurrency === 'USD' ? 'USD' : 'VNĐ'} /{' '}
              {salaryPeriod === 'YEAR' ? 'năm' : 'tháng'})
            </label>
            <div
              className={`${styles.salaryControl} ${
                fieldErrors.expectedSalaryMin ? styles.salaryControlError : ''
              }`}
            >
              <button
                type="button"
                className={`${styles.stepBtn} ${styles.stepBtnDecrease}`}
                aria-label={`Giảm mức lương tối thiểu ${salaryStepLabel}`}
                title={`Giảm ${salaryStepLabel}`}
                onClick={() => handleSalaryStep('expectedSalaryMin', -1)}
              >
                −
              </button>
              <input
                ref={salaryMinInputRef}
                id="profile-salary-min"
                type="text"
                inputMode="decimal"
                placeholder={salaryCurrency === 'USD' ? 'Ví dụ: 1,500' : 'Ví dụ: 15.000.000'}
                className={styles.salaryInput}
                value={formatSalaryDisplay(values.expectedSalaryMin, salaryCurrency, {
                  preserveTrailingDecimal: editingSalaryField === 'expectedSalaryMin',
                })}
                onFocus={() => setEditingSalaryField('expectedSalaryMin')}
                onBlur={() => setEditingSalaryField(null)}
                onChange={(e) => handleSalaryInputChange('expectedSalaryMin', e)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    handleSalaryStep('expectedSalaryMin', 1);
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    handleSalaryStep('expectedSalaryMin', -1);
                  }
                }}
              />
              <button
                type="button"
                className={`${styles.stepBtn} ${styles.stepBtnIncrease}`}
                aria-label={`Tăng mức lương tối thiểu ${salaryStepLabel}`}
                title={`Tăng ${salaryStepLabel}`}
                onClick={() => handleSalaryStep('expectedSalaryMin', 1)}
              >
                +
              </button>
            </div>
            {fieldErrors.expectedSalaryMin && (
              <span className={styles.errorText} role="alert">
                {fieldErrors.expectedSalaryMin}
              </span>
            )}
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="profile-salary-max" className={styles.label}>
              Tối đa ({salaryCurrency === 'USD' ? 'USD' : 'VNĐ'} /{' '}
              {salaryPeriod === 'YEAR' ? 'năm' : 'tháng'})
            </label>
            <div
              className={`${styles.salaryControl} ${
                fieldErrors.expectedSalaryMax ? styles.salaryControlError : ''
              }`}
            >
              <button
                type="button"
                className={`${styles.stepBtn} ${styles.stepBtnDecrease}`}
                aria-label={`Giảm mức lương tối đa ${salaryStepLabel}`}
                title={`Giảm ${salaryStepLabel}`}
                onClick={() => handleSalaryStep('expectedSalaryMax', -1)}
              >
                −
              </button>
              <input
                ref={salaryMaxInputRef}
                id="profile-salary-max"
                type="text"
                inputMode="decimal"
                placeholder={salaryCurrency === 'USD' ? 'Ví dụ: 2,500' : 'Ví dụ: 25.000.000'}
                className={styles.salaryInput}
                value={formatSalaryDisplay(values.expectedSalaryMax, salaryCurrency, {
                  preserveTrailingDecimal: editingSalaryField === 'expectedSalaryMax',
                })}
                onFocus={() => setEditingSalaryField('expectedSalaryMax')}
                onBlur={() => setEditingSalaryField(null)}
                onChange={(e) => handleSalaryInputChange('expectedSalaryMax', e)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    handleSalaryStep('expectedSalaryMax', 1);
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    handleSalaryStep('expectedSalaryMax', -1);
                  }
                }}
              />
              <button
                type="button"
                className={`${styles.stepBtn} ${styles.stepBtnIncrease}`}
                aria-label={`Tăng mức lương tối đa ${salaryStepLabel}`}
                title={`Tăng ${salaryStepLabel}`}
                onClick={() => handleSalaryStep('expectedSalaryMax', 1)}
              >
                +
              </button>
            </div>
            {fieldErrors.expectedSalaryMax && (
              <span className={styles.errorText} role="alert">
                {fieldErrors.expectedSalaryMax}
              </span>
            )}
          </div>
        </div>
        {salaryNotice && (
          <span className={styles.salaryNotice} role="status">
            {salaryNotice}
          </span>
        )}
        <span className={styles.helperText}>
          Dùng nút − / + hoặc phím ↑ / ↓ để tăng giảm mỗi bước {salaryStepLabel}. Khi đối sánh gợi ý nghề, hệ thống tự quy đổi về VNĐ/tháng.
        </span>
      </section>

      {/* Preferred Location Section */}
      <section className={styles.sectionBlock} aria-labelledby="location-section-title">
        <h3 id="location-section-title" className={styles.sectionTitle}>
          Địa điểm làm việc ưu tiên
        </h3>

        <div className={styles.rowTwoCols}>
          <div className={styles.fieldGroup}>
            <SingleSelectCombobox
              id="profile-province"
              label="Tỉnh / Thành phố"
              options={provinceOptions}
              value={(values.preferredProvinceCode ?? '').trim()}
              displayValueOverride={selectedProvince ? undefined : values.preferredLocation}
              placeholder="Tìm và chọn tỉnh/thành phố (34 tỉnh/thành)..."
              loading={isProvincesLoading}
              loadError={provincesError}
              onRetry={fetchProvinces}
              emptyText="Không tìm thấy tỉnh/thành phố phù hợp."
              listboxLabel="Danh sách 34 tỉnh thành phố"
              errorText={fieldErrors.preferredProvinceCode ?? fieldErrors.preferredLocation}
              onChange={handleProvinceSelection}
            />
            {hasLegacyLocationOnly && (
              <span className={styles.helperText}>
                Địa điểm đã lưu trước đây: <strong>{values.preferredLocation}</strong>. Hãy chọn lại tỉnh/thành trong danh mục để đồng bộ chỉ số thị trường theo khu vực.
              </span>
            )}
          </div>

          <MultiSelectCombobox
            id="profile-wards"
            label="Phường / Xã ưu tiên"
            options={wardOptions}
            selectedItems={selectedWardChips}
            maxSelections={MAX_PREFERRED_WARDS}
            disabled={!selectedProvince}
            disabledPlaceholder="Chọn tỉnh/thành phố trước để lọc phường/xã"
            placeholder="Tìm và chọn nhiều phường/xã..."
            loading={isProvincesLoading || isWardsLoading}
            loadError={wardsError}
            onRetry={() => fetchWards(values.preferredProvinceCode ?? '')}
            emptyText="Không tìm thấy phường/xã phù hợp."
            listboxLabel="Danh sách phường xã"
            errorText={fieldErrors.preferredWards}
            onToggle={handleToggleWard}
            onRemove={handleRemoveWard}
            onClearAll={() => updateField('preferredWards', [])}
          />
        </div>

        {pendingProvinceSwitch && (
          <div className={styles.confirmBanner} role="alertdialog" aria-label="Xác nhận đổi tỉnh thành phố">
            <span>
              {pendingProvinceSwitch.name
                ? `Đổi sang "${pendingProvinceSwitch.name}" sẽ xóa ${(values.preferredWards ?? []).length} phường/xã đã chọn. Bạn có muốn tiếp tục không?`
                : `Bỏ chọn tỉnh/thành phố sẽ xóa ${(values.preferredWards ?? []).length} phường/xã đã chọn. Bạn có muốn tiếp tục không?`}
            </span>
            <div className={styles.confirmActions}>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPendingProvinceSwitch(null)}
              >
                Giữ nguyên
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() =>
                  applyProvinceChange(pendingProvinceSwitch.code, pendingProvinceSwitch.name)
                }
              >
                Xác nhận đổi
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Target Industry & Occupations Section */}
      <section className={styles.sectionBlock} aria-labelledby="career-target-section-title">
        <h3 id="career-target-section-title" className={styles.sectionTitle}>
          Ngành nghề &amp; Nghề mục tiêu
        </h3>

        <div className={styles.rowTwoCols}>
          <SingleSelectCombobox
            id="profile-industry"
            label="Ngành nghề mục tiêu"
            options={industryOptions}
            value={matchedIndustryGroup?.industry ?? values.targetIndustry}
            displayValueOverride={values.targetIndustry}
            placeholder="Tìm và chọn ngành nghề mục tiêu..."
            loading={isIndustriesLoading}
            loadError={industriesError}
            onRetry={() => fetchIndustries()}
            emptyText="Không tìm thấy ngành nghề phù hợp."
            listboxLabel="Danh sách ngành nghề mục tiêu"
            errorText={fieldErrors.targetIndustry}
            onChange={(nextValue) => handleIndustrySelection(nextValue)}
          />

          <MultiSelectCombobox
            id="profile-target-occupations"
            label="Nghề nghiệp mục tiêu cụ thể"
            options={occupationOptions}
            selectedItems={selectedOccupationChips}
            maxSelections={MAX_TARGET_OCCUPATIONS}
            disabled={!matchedIndustryGroup}
            disabledPlaceholder="Chọn ngành nghề mục tiêu trước để chọn nghề"
            placeholder="Tìm và chọn các nghề cụ thể..."
            loading={isIndustriesLoading}
            emptyText="Không tìm thấy nghề nghiệp phù hợp trong ngành này."
            listboxLabel="Danh sách nghề mục tiêu"
            errorText={fieldErrors.targetOccupationIds}
            onToggle={handleToggleOccupation}
            onRemove={handleRemoveOccupation}
            onClearAll={() => updateField('targetOccupationIds', [])}
          />
        </div>
      </section>

      {/* Career goal & recommendation priority */}
      <section className={styles.sectionBlock} aria-labelledby="career-goal-section-title">
        <h3 id="career-goal-section-title" className={styles.sectionTitle}>
          Mục tiêu &amp; ưu tiên gợi ý
        </h3>
        <div className={styles.fieldGroup}>
          <label htmlFor="profile-priority" className={styles.label}>
            Ưu tiên gợi ý nghề nghiệp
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
      </section>

      <div className={styles.actions}>
        {isDirty && (
          <span className={styles.dirtyHint} role="status">
            Bạn có thay đổi chưa lưu
          </span>
        )}
        <div className={styles.actionButtons}>
          {isDirty && (
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => {
                setValues(initialValues);
                setExperiencePreset(initialExperience.preset);
                setFieldErrors({});
                setPendingProvinceSwitch(null);
                setSalaryNotice(null);
                salaryOriginsRef.current = createSalaryOriginState(
                  initialValues.expectedSalaryMin,
                  initialValues.expectedSalaryMax,
                  initialValues.salaryPeriod ?? 'MONTH'
                );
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
