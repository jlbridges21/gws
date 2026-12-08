'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

export type SelectOption = { value: string; label: React.ReactNode };

/**
 * Thin wrapper around the Base UI Select for the common "pick one of these" case.
 * Empty string represents "nothing selected" (e.g. Unassigned / All).
 */
export function SimpleSelect({
  value,
  onChange,
  options,
  placeholder,
  className,
  size = 'default',
  id,
  disabled,
  'aria-label': ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  size?: 'sm' | 'default';
  id?: string;
  disabled?: boolean;
  'aria-label'?: string;
}) {
  const items = options.map((o) => ({ value: o.value, label: o.label }));
  return (
    <Select
      items={items}
      value={value}
      onValueChange={(v) => onChange((v as string | null) ?? '')}
      disabled={disabled}
    >
      <SelectTrigger id={id} size={size} className={cn('w-full bg-white', className)} aria-label={ariaLabel}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
