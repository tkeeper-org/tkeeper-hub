import { createContext, type ComponentChildren } from 'preact';
import { useContext, useState } from 'preact/hooks';
import { INTENT_LIST_THRESHOLD } from '../../constant/transaction-preview.ts';
import { Modal } from '../common/Modal.tsx';

const insideListDialog = createContext(false);

export function IntentListReview({
  title,
  count,
  items = title.toLowerCase(),
  summary,
  children
}: {
  title: string;
  count: number;
  items?: string;
  summary?: ComponentChildren;
  children: () => ComponentChildren;
}) {
  const inside = useContext(insideListDialog);
  const [open, setOpen] = useState(false);

  if (inside || count < INTENT_LIST_THRESHOLD) return <>{children()}</>;

  return (
    <div class="intent-list-disclosure">
      {summary}
      <button
        type="button"
        class="button"
        aria-haspopup="dialog"
        aria-label={items === 'items' ? `View ${count} items in ${title}` : undefined}
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen(true);
        }}
      >
        View {count} {items}
      </button>
      {open && (
        <Modal title={title} onClose={() => setOpen(false)} wide className="intent-list-dialog" dismissOnBackdrop>
          <div class="modal-body intent-section" tabIndex={0} role="region" aria-label={title}>
            <insideListDialog.Provider value={true}>{children()}</insideListDialog.Provider>
          </div>
        </Modal>
      )}
    </div>
  );
}
