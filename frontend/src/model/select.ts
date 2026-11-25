import type { JSX } from 'preact';

export interface SelectOption {
  value: string;
  label: string;
  group: string;
  description: string;
  disabled: boolean;
}

export type SelectProps = Omit<JSX.IntrinsicElements['select'], 'multiple' | 'ref' | 'role'> & { searchable?: boolean };
