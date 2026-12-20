import { useId } from 'react';
import { SingleSelectCombobox } from '../../features/profile/components/ProfileCombobox';

export interface SelectOption {
  value: string;
  label: string;
  subtitle?: string;
  disabled?: boolean;
}

interface SelectProps {
  label: string;
  value: string;
  options: ReadonlyArray<SelectOption>;
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Search box inside the list; on by default when there are more than 8 options. */
  searchable?: boolean;
  errorText?: string;
  className?: string;
  /** Label read by screen readers only. */
  hideLabel?: boolean;
}

/**
 * App-wide single select. Wraps the candidate SingleSelectCombobox so every screen
 * (candidate and admin) shares one look, keyboard behaviour and light/dark styling.
 */
export function Select({ label, value, options, onChange, id, placeholder = 'Chọn một mục', disabled, searchable, errorText, className, hideLabel }: SelectProps) {
  const fallbackId = useId();
  const enabled = options.filter(option => !option.disabled);
  return (
    <div className={className}>
      <SingleSelectCombobox
        id={id ?? `select-${fallbackId}`}
        label={label}
        hideLabel={hideLabel}
        options={enabled}
        value={value}
        placeholder={placeholder}
        searchable={searchable ?? enabled.length > 8}
        clearable={false}
        disabled={disabled}
        errorText={errorText}
        onChange={next => onChange(next)}
      />
    </div>
  );
}
