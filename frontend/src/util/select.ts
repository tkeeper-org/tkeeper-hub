import { BUILDER_SEARCH_WORDS } from '../constant/policy-builder.ts';
import { isValidElement, toChildArray, type ComponentChildren } from 'preact';
import type { SelectOption } from '../model/select.ts';

function optionText(children: ComponentChildren): string {
  return toChildArray(children)
    .map((child) =>
      isValidElement(child)
        ? optionText((child.props as { children?: ComponentChildren }).children)
        : String(child ?? '')
    )
    .join('');
}

export function selectOptions(children: ComponentChildren, group = '', disabled = false): SelectOption[] {
  return toChildArray(children).flatMap((child) => {
    if (!isValidElement(child)) return [];

    const props = child.props as {
      children?: ComponentChildren;
      value?: unknown;
      label?: string;
      title?: string;
      disabled?: boolean;
    };

    if (child.type === 'option') {
      const label = props.label ?? optionText(props.children);

      return [
        {
          value: String(props.value ?? label),
          label,
          group,
          description: props.title ?? '',
          disabled: disabled || props.disabled === true
        }
      ];
    }

    return selectOptions(
      props.children,
      child.type === 'optgroup' ? (props.label ?? '') : group,
      disabled || props.disabled === true
    );
  });
}

export function filterSelectOptions(options: SelectOption[], query: string): SelectOption[] {
  const words = query.toLocaleLowerCase().trim().split(BUILDER_SEARCH_WORDS).filter(Boolean);

  return options.filter((option) =>
    words.every((word) =>
      `${option.label} ${option.value} ${option.group} ${option.description}`.toLocaleLowerCase().includes(word)
    )
  );
}
