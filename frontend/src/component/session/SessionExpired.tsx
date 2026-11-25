import { ErrorNotice } from '../common/Feedback.tsx';
import { Modal } from '../common/Modal.tsx';

export function SessionExpired({
  busy,
  error,
  onSignIn,
  onSignOut,
  onCancel,
  switching = false,
  onClose = () => {}
}: {
  busy: boolean;
  error: Error | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onCancel: () => void;
  switching?: boolean;
  onClose?: () => void;
}) {
  return (
    <Modal
      title={switching ? 'Use another account' : 'Sign in again'}
      onClose={onClose}
      busy={busy}
      dismissible={switching}
    >
      <div class="modal-body">
        <p>
          {switching
            ? 'Sign in with an account that has access.'
            : 'Your sign-in has expired. Your open work is still here.'}
        </p>
        <ErrorNotice error={error} />
      </div>
      <div class="modal-actions">
        {busy ? (
          <button class="button danger" onClick={onCancel}>
            Cancel
          </button>
        ) : (
          <button class="button" onClick={onSignOut}>
            Sign out
          </button>
        )}
        <button class="button primary" onClick={onSignIn} disabled={busy}>
          {busy ? 'Waiting for sign-in…' : 'Sign in again'}
        </button>
      </div>
    </Modal>
  );
}
