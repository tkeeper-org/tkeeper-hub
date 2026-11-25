import { CONFIRMATION_EVENT, NAVIGATION_GUARD_EVENT } from '../constant/ui.ts';
import type { ConfirmationOptions, ConfirmationRequest } from '../model/confirmation.ts';

export function canNavigate(): boolean {
  return window.dispatchEvent(new Event(NAVIGATION_GUARD_EVENT, { cancelable: true }));
}

export function confirmAction(options: ConfirmationOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const event = new CustomEvent<ConfirmationRequest>(CONFIRMATION_EVENT, {
      detail: { options, resolve },
      cancelable: true
    });

    if (window.dispatchEvent(event)) resolve(false);
  });
}

export function confirmDiscard(description = 'Your unsaved changes will be lost.'): Promise<boolean> {
  return confirmAction({
    title: 'Discard changes?',
    description,
    confirmLabel: 'Discard changes',
    cancelLabel: 'Keep editing',
    destructive: true
  });
}
