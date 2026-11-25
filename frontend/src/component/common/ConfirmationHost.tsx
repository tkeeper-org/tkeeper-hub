import { useEffect, useRef, useState } from 'preact/hooks';
import { CONFIRMATION_EVENT } from '../../constant/ui.ts';
import type { ConfirmationRequest } from '../../model/confirmation.ts';
import { Modal } from './Modal.tsx';

export function ConfirmationHost() {
  const current = useRef<ConfirmationRequest | null>(null);

  const [request, setRequest] = useState<ConfirmationRequest | null>(null);

  useEffect(() => {
    const receive = (event: Event) => {
      event.preventDefault();

      const next = (event as CustomEvent<ConfirmationRequest>).detail;

      if (current.current) {
        next.resolve(false);

        return;
      }

      current.current = next;
      setRequest(next);
    };

    window.addEventListener(CONFIRMATION_EVENT, receive);

    return () => {
      window.removeEventListener(CONFIRMATION_EVENT, receive);

      current.current?.resolve(false);
      current.current = null;
    };
  }, []);

  function finish(accepted: boolean) {
    current.current?.resolve(accepted);
    current.current = null;

    setRequest(null);
  }

  if (!request) return null;

  return (
    <Modal title={request.options.title} onClose={() => finish(false)}>
      <div class="modal-body">
        <p class="form-intro">{request.options.description}</p>
      </div>
      <div class="modal-actions">
        <button class="button" autoFocus onClick={() => finish(false)}>
          {request.options.cancelLabel ?? 'Cancel'}
        </button>
        <button class={`button ${request.options.destructive ? 'danger' : 'primary'}`} onClick={() => finish(true)}>
          {request.options.confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
