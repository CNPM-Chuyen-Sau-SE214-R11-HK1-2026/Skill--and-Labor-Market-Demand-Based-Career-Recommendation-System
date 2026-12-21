import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { normalizeSearchText } from '../utils/profileValidation';
import styles from './ProfileCombobox.module.css';

export interface ComboboxOption {
  value: string;
  label: string;
  subtitle?: string;
}

/**
 * Resolves the initial active option index when opening a combobox or updating its filtered list:
 * highlights the currently selected option if present in the filtered list, otherwise the first option.
 */
export function resolveComboboxActiveIndex(
  filteredOptions: ReadonlyArray<ComboboxOption>,
  selectedValues: ReadonlySet<string> | string
): number {
  if (filteredOptions.length === 0) {
    return -1;
  }
  const selectedIdx =
    typeof selectedValues === 'string'
      ? selectedValues
        ? filteredOptions.findIndex((opt) => opt.value === selectedValues)
        : -1
      : filteredOptions.findIndex((opt) => selectedValues.has(opt.value));
  return selectedIdx >= 0 ? selectedIdx : 0;
}

export interface SingleSelectComboboxProps {
  id: string;
  label: string;
  options: ReadonlyArray<ComboboxOption>;
  value: string;
  displayValueOverride?: string;
  placeholder?: string;
  searchable?: boolean;
  clearable?: boolean;
  disabled?: boolean;
  loading?: boolean;
  errorText?: string;
  loadError?: string | null;
  onRetry?: () => void;
  emptyText?: string;
  listboxLabel?: string;
  /** Keep the label for screen readers only (for compact toolbars). */
  hideLabel?: boolean;
  onChange: (value: string, option: ComboboxOption | null) => void;
}

export const SingleSelectCombobox: React.FC<SingleSelectComboboxProps> = ({
  id,
  hideLabel = false,
  label,
  options,
  value,
  displayValueOverride,
  placeholder = 'Chọn một mục...',
  searchable = true,
  clearable = true,
  disabled = false,
  loading = false,
  errorText,
  loadError,
  onRetry,
  emptyText = 'Không tìm thấy kết quả phù hợp.',
  listboxLabel,
  onChange,
}) => {
  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const composingRef = useRef(false);
  const valueRef = useRef(value);
  valueRef.current = value;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const selectedLabel = selectedOption?.label ?? displayValueOverride ?? '';

  const filteredOptions = useMemo(() => {
    if (!searchable) {
      return options;
    }
    const normalizedQuery = normalizeSearchText(query);
    if (!normalizedQuery) {
      return options;
    }
    return options.filter((option) => {
      const hay = normalizeSearchText(
        option.subtitle ? `${option.label} ${option.subtitle}` : option.label
      );
      return hay.includes(normalizedQuery);
    });
  }, [options, query, searchable]);

  const activeOption = open && activeIndex >= 0 ? filteredOptions[activeIndex] : undefined;

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
      setQuery('');
      setDraft(null);
      setActiveIndex(-1);
    }
  }, [disabled, open]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
        setQuery('');
        setDraft(null);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open || disabled) {
      setActiveIndex(-1);
      return;
    }
    const nextIndex = resolveComboboxActiveIndex(filteredOptions, valueRef.current);
    setActiveIndex(nextIndex);
    if (nextIndex < 0) return;
    const frameId = requestAnimationFrame(() => {
      document
        .getElementById(`${uid}-opt-${nextIndex}`)
        ?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frameId);
  }, [open, disabled, filteredOptions, uid]);

  const closePopup = () => {
    setOpen(false);
    setQuery('');
    setDraft(null);
    setActiveIndex(-1);
  };

  const openPopup = () => {
    if (disabled) return;
    setQuery('');
    setDraft(null);
    setOpen(true);
    setActiveIndex(resolveComboboxActiveIndex(options, value));
  };

  const scrollOptionIntoView = (index: number) => {
    const target = filteredOptions[index];
    if (!target) return;
    requestAnimationFrame(() => {
      document.getElementById(`${uid}-opt-${index}`)?.scrollIntoView({ block: 'nearest' });
    });
  };

  const selectOption = (option: ComboboxOption) => {
    onChange(option.value, option);
    closePopup();
    inputRef.current?.focus();
  };

  const handleClear = () => {
    onChange('', null);
    setQuery('');
    setDraft(null);
    setActiveIndex(open ? resolveComboboxActiveIndex(options, '') : -1);
    inputRef.current?.focus();
  };

  const showClearBtn = clearable && !disabled && Boolean(value || selectedLabel);
  const inputDisplayValue = searchable
    ? draft ?? (open ? query : selectedLabel)
    : selectedLabel;

  return (
    <div
      ref={rootRef}
      className={styles.comboboxRoot}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          closePopup();
        }
      }}
    >
      <div className={hideLabel ? styles.srOnly : styles.labelRow}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
      </div>

      <div
        className={`${styles.controlWrap} ${errorText ? styles.controlWrapError : ''} ${
          disabled ? styles.controlWrapDisabled : ''
        }`}
      >
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          readOnly={!searchable}
          disabled={disabled}
          aria-autocomplete={searchable ? 'list' : 'none'}
          aria-expanded={open}
          aria-controls={open ? `${uid}-listbox` : undefined}
          aria-activedescendant={activeOption ? `${uid}-opt-${activeIndex}` : undefined}
          aria-invalid={Boolean(errorText)}
          title={!open && selectedLabel ? selectedLabel : undefined}
          className={`${styles.input} ${!searchable ? styles.inputReadOnly : ''}`}
          placeholder={loading ? 'Đang tải danh sách...' : placeholder}
          value={inputDisplayValue}
          onFocus={() => {
            if (!open && !disabled && searchable) {
              openPopup();
            }
          }}
          onClick={() => {
            if (disabled) return;
            if (!searchable) {
              if (open) {
                closePopup();
              } else {
                openPopup();
              }
            } else if (!open) {
              openPopup();
            }
          }}
          onCompositionStart={(event) => {
            composingRef.current = true;
            setDraft(event.currentTarget.value);
          }}
          onCompositionEnd={(event) => {
            composingRef.current = false;
            const nextVal = event.currentTarget.value;
            setDraft(null);
            setOpen(true);
            setQuery(nextVal);
          }}
          onChange={(event) => {
            if (!searchable) return;
            const nextVal = event.currentTarget.value;
            setOpen(true);
            if (composingRef.current) {
              setDraft(nextVal);
            } else {
              setQuery(nextVal);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              if (composingRef.current || event.nativeEvent.isComposing || event.keyCode === 229) {
                return;
              }
              if (!open) {
                openPopup();
                return;
              }
              if (activeOption) {
                selectOption(activeOption);
              }
              return;
            }
            if (composingRef.current || event.nativeEvent.isComposing || event.keyCode === 229) {
              return;
            }
            if (event.key === 'Escape' && open) {
              event.preventDefault();
              closePopup();
              return;
            }
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              if (!open) {
                openPopup();
                return;
              }
              if (filteredOptions.length === 0) return;
              const next = activeIndex < filteredOptions.length - 1 ? activeIndex + 1 : 0;
              setActiveIndex(next);
              scrollOptionIntoView(next);
              return;
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              if (!open) {
                openPopup();
                return;
              }
              if (filteredOptions.length === 0) return;
              const next = activeIndex > 0 ? activeIndex - 1 : filteredOptions.length - 1;
              setActiveIndex(next);
              scrollOptionIntoView(next);
              return;
            }
          }}
        />

        <div className={styles.controlIcons}>
          {showClearBtn && (
            <button
              type="button"
              className={styles.iconBtn}
              aria-label={`Xóa lựa chọn ${label}`}
              title={`Xóa lựa chọn ${label}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={handleClear}
            >
              ×
            </button>
          )}
          <button
            type="button"
            className={styles.iconBtn}
            disabled={disabled}
            aria-label={open ? `Đóng danh sách ${label}` : `Mở danh sách ${label}`}
            title={open ? `Đóng danh sách ${label}` : `Mở danh sách ${label}`}
            tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (disabled) return;
              if (open) {
                closePopup();
              } else {
                openPopup();
                inputRef.current?.focus();
              }
            }}
          >
            <span className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} aria-hidden="true">
              ▼
            </span>
          </button>
        </div>

        {open && (
          <div className={styles.popup}>
            {loading ? (
              <p className={styles.popupStatus} role="status">
                Đang tải dữ liệu...
              </p>
            ) : loadError ? (
              <div className={styles.popupError} role="alert">
                <span>{loadError}</span>
                {onRetry && (
                  <button
                    type="button"
                    className={styles.retryBtn}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={onRetry}
                  >
                    Thử lại
                  </button>
                )}
              </div>
            ) : filteredOptions.length === 0 ? (
              <p className={styles.popupStatus} role="status">
                {emptyText}
              </p>
            ) : (
              <ul
                id={`${uid}-listbox`}
                role="listbox"
                aria-label={listboxLabel ?? label}
                className={styles.listbox}
              >
                {filteredOptions.map((option, index) => {
                  const isSelected = option.value === value;
                  return (
                    <li
                      key={option.value}
                      id={`${uid}-opt-${index}`}
                      role="option"
                      aria-selected={isSelected}
                      data-highlighted={index === activeIndex}
                      className={styles.option}
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectOption(option)}
                    >
                      <span className={styles.optionContent}>
                        <span className={styles.optionLabel}>{option.label}</span>
                        {option.subtitle && (
                          <span className={styles.optionSubtitle}>{option.subtitle}</span>
                        )}
                      </span>
                      {isSelected && (
                        <span className={styles.checkMark} aria-hidden="true">
                          ✓
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      {errorText && (
        <span className={styles.errorText} role="alert">
          {errorText}
        </span>
      )}
    </div>
  );
};

export interface MultiSelectComboboxProps {
  id: string;
  label: string;
  options: ReadonlyArray<ComboboxOption>;
  selectedItems: ReadonlyArray<{ value: string; label: string }>;
  maxSelections: number;
  placeholder?: string;
  disabledPlaceholder?: string;
  disabled?: boolean;
  loading?: boolean;
  errorText?: string;
  loadError?: string | null;
  onRetry?: () => void;
  emptyText?: string;
  listboxLabel?: string;
  onToggle: (option: ComboboxOption) => void;
  onRemove: (value: string) => void;
  onClearAll?: () => void;
}

export const MultiSelectCombobox: React.FC<MultiSelectComboboxProps> = ({
  id,
  label,
  options,
  selectedItems,
  maxSelections,
  placeholder = 'Tìm và chọn nhiều mục...',
  disabledPlaceholder = 'Chưa thể chọn',
  disabled = false,
  loading = false,
  errorText,
  loadError,
  onRetry,
  emptyText = 'Không tìm thấy mục phù hợp.',
  listboxLabel,
  onToggle,
  onRemove,
  onClearAll,
}) => {
  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const composingRef = useRef(false);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);

  const selectedSet = useMemo(
    () => new Set(selectedItems.map((item) => item.value)),
    [selectedItems]
  );
  const selectedSetRef = useRef(selectedSet);
  selectedSetRef.current = selectedSet;

  const isAtLimit = selectedItems.length >= maxSelections;

  const filteredOptions = useMemo(() => {
    const normalizedQuery = normalizeSearchText(query);
    if (!normalizedQuery) {
      return options;
    }
    return options.filter((option) => {
      const hay = normalizeSearchText(
        option.subtitle ? `${option.label} ${option.subtitle}` : option.label
      );
      return hay.includes(normalizedQuery);
    });
  }, [options, query]);

  const activeOption = open && activeIndex >= 0 ? filteredOptions[activeIndex] : undefined;

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
      setQuery('');
      setDraft(null);
      setActiveIndex(-1);
    }
  }, [disabled, open]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
        setQuery('');
        setDraft(null);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open || disabled) {
      setActiveIndex(-1);
      return;
    }
    const nextIndex = resolveComboboxActiveIndex(filteredOptions, selectedSetRef.current);
    setActiveIndex(nextIndex);
    if (nextIndex < 0) return;
    const frameId = requestAnimationFrame(() => {
      document
        .getElementById(`${uid}-mopt-${nextIndex}`)
        ?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frameId);
  }, [open, disabled, filteredOptions, uid]);

  const closePopup = () => {
    setOpen(false);
    setQuery('');
    setDraft(null);
    setActiveIndex(-1);
  };

  const openPopup = () => {
    if (disabled) return;
    setOpen(true);
    setActiveIndex(resolveComboboxActiveIndex(filteredOptions, selectedSet));
  };

  const scrollOptionIntoView = (index: number) => {
    const target = filteredOptions[index];
    if (!target) return;
    requestAnimationFrame(() => {
      document.getElementById(`${uid}-mopt-${index}`)?.scrollIntoView({ block: 'nearest' });
    });
  };

  const tryToggle = (option: ComboboxOption) => {
    const alreadySelected = selectedSet.has(option.value);
    if (!alreadySelected && isAtLimit) {
      return;
    }
    onToggle(option);
  };

  return (
    <div
      ref={rootRef}
      className={styles.comboboxRoot}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          closePopup();
        }
      }}
    >
      <div className={styles.labelRow}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        <span
          className={`${styles.countBadge} ${isAtLimit ? styles.countBadgeLimit : ''}`}
        >
          Đã chọn {selectedItems.length}/{maxSelections}
        </span>
      </div>

      <div
        className={`${styles.controlWrap} ${errorText ? styles.controlWrapError : ''} ${
          disabled ? styles.controlWrapDisabled : ''
        }`}
      >
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          disabled={disabled}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? `${uid}-mlistbox` : undefined}
          aria-activedescendant={activeOption ? `${uid}-mopt-${activeIndex}` : undefined}
          aria-invalid={Boolean(errorText)}
          className={styles.input}
          placeholder={disabled ? disabledPlaceholder : loading ? 'Đang tải danh sách...' : placeholder}
          value={draft ?? query}
          onFocus={() => {
            if (!disabled && !open) {
              openPopup();
            }
          }}
          onClick={() => {
            if (!disabled && !open) {
              openPopup();
            }
          }}
          onCompositionStart={(event) => {
            composingRef.current = true;
            setDraft(event.currentTarget.value);
          }}
          onCompositionEnd={(event) => {
            composingRef.current = false;
            const nextVal = event.currentTarget.value;
            setDraft(null);
            setOpen(true);
            setQuery(nextVal);
          }}
          onChange={(event) => {
            const nextVal = event.currentTarget.value;
            setOpen(true);
            if (composingRef.current) {
              setDraft(nextVal);
            } else {
              setQuery(nextVal);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              if (composingRef.current || event.nativeEvent.isComposing || event.keyCode === 229) {
                return;
              }
              if (!open) {
                openPopup();
                return;
              }
              if (activeOption) {
                tryToggle(activeOption);
              }
              return;
            }
            if (composingRef.current || event.nativeEvent.isComposing || event.keyCode === 229) {
              return;
            }
            if (event.key === 'Escape' && open) {
              event.preventDefault();
              closePopup();
              return;
            }
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              if (!open) {
                openPopup();
                return;
              }
              if (filteredOptions.length === 0) return;
              const next = activeIndex < filteredOptions.length - 1 ? activeIndex + 1 : 0;
              setActiveIndex(next);
              scrollOptionIntoView(next);
              return;
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              if (!open) {
                openPopup();
                return;
              }
              if (filteredOptions.length === 0) return;
              const next = activeIndex > 0 ? activeIndex - 1 : filteredOptions.length - 1;
              setActiveIndex(next);
              scrollOptionIntoView(next);
              return;
            }
          }}
        />

        <div className={styles.controlIcons}>
          {query && !disabled && (
            <button
              type="button"
              className={styles.iconBtn}
              aria-label={`Xóa từ khóa lọc ${label}`}
              title={`Xóa từ khóa lọc ${label}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setQuery('');
                setDraft(null);
                inputRef.current?.focus();
              }}
            >
              ×
            </button>
          )}
          <button
            type="button"
            className={styles.iconBtn}
            disabled={disabled}
            aria-label={open ? `Đóng danh sách ${label}` : `Mở danh sách ${label}`}
            title={open ? `Đóng danh sách ${label}` : `Mở danh sách ${label}`}
            tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (disabled) return;
              if (open) {
                closePopup();
              } else {
                openPopup();
                inputRef.current?.focus();
              }
            }}
          >
            <span className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} aria-hidden="true">
              ▼
            </span>
          </button>
        </div>

        {open && !disabled && (
          <div className={styles.popup}>
            {loading ? (
              <p className={styles.popupStatus} role="status">
                Đang tải dữ liệu...
              </p>
            ) : loadError ? (
              <div className={styles.popupError} role="alert">
                <span>{loadError}</span>
                {onRetry && (
                  <button
                    type="button"
                    className={styles.retryBtn}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={onRetry}
                  >
                    Thử lại
                  </button>
                )}
              </div>
            ) : filteredOptions.length === 0 ? (
              <p className={styles.popupStatus} role="status">
                {emptyText}
              </p>
            ) : (
              <>
                <ul
                  id={`${uid}-mlistbox`}
                  role="listbox"
                  aria-multiselectable="true"
                  aria-label={listboxLabel ?? label}
                  className={styles.listbox}
                >
                  {filteredOptions.map((option, index) => {
                    const isSelected = selectedSet.has(option.value);
                    const isOptionDisabled = !isSelected && isAtLimit;
                    return (
                      <li
                        key={option.value}
                        id={`${uid}-mopt-${index}`}
                        role="option"
                        aria-selected={isSelected}
                        aria-disabled={isOptionDisabled}
                        data-highlighted={index === activeIndex}
                        data-disabled={isOptionDisabled}
                        className={styles.option}
                        onMouseEnter={() => setActiveIndex(index)}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => tryToggle(option)}
                      >
                        <span
                          className={`${styles.checkboxBox} ${
                            isSelected ? styles.checkboxBoxChecked : ''
                          }`}
                          aria-hidden="true"
                        >
                          {isSelected ? '✓' : ''}
                        </span>
                        <span className={styles.optionContent}>
                          <span className={styles.optionLabel}>{option.label}</span>
                          {option.subtitle && (
                            <span className={styles.optionSubtitle}>{option.subtitle}</span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {isAtLimit && (
                  <div className={styles.popupFooter} role="status">
                    Đã đạt giới hạn tối đa {maxSelections} mục. Bỏ chọn bớt để chọn thêm.
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {selectedItems.length > 0 && (
        <ul className={styles.chipList} aria-label={`${label} đã chọn`}>
          {selectedItems.map((item) => (
            <li key={item.value} className={styles.chip}>
              <span className={styles.chipText} title={item.label}>
                {item.label}
              </span>
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={`Bỏ chọn ${item.label}`}
                title={`Bỏ chọn ${item.label}`}
                onClick={() => onRemove(item.value)}
              >
                ×
              </button>
            </li>
          ))}
          {onClearAll && selectedItems.length > 1 && (
            <li>
              <button
                type="button"
                className={styles.clearAllBtn}
                onClick={onClearAll}
              >
                Xóa tất cả
              </button>
            </li>
          )}
        </ul>
      )}

      {errorText && (
        <span className={styles.errorText} role="alert">
          {errorText}
        </span>
      )}
    </div>
  );
};
