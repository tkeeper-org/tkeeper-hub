import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ActionButton } from './ActionButton.tsx';
import { NAVIGATION, NAVIGATION_GROUPS } from '../../constant/ui.ts';
import type { Actor, OperationSummary, Page } from '../../model/hub.ts';
import { isPlainClick, routePath } from '../../util/route.ts';
import { useServerClock } from '../../util/useServerClock.ts';
import { available } from '../../util/operation.ts';
import { Icon } from './Icon.tsx';
import { Modal } from './Modal.tsx';
import { AccountMenu } from './AccountMenu.tsx';

export function OperationSidebar({
  operations,
  pendingCount,
  serverTime,
  onResume,
  ...props
}: Omit<Parameters<typeof Sidebar>[0], 'waiting'> & {
  operations: OperationSummary[];
  pendingCount?: number;
  serverTime?: string;
  onResume: () => void;
}) {
  const now = useServerClock(operations[0]?.serverTime ?? serverTime, onResume);
  const waiting = pendingCount ?? operations.filter((item) => available(item, now)).length;

  return <Sidebar {...props} waiting={waiting} />;
}

export function Sidebar(props: {
  actor: Actor;
  page: Page;
  visiblePages: readonly Page[];
  waiting?: number;
  onNavigate: (page: Page) => void;
  onSignOut: () => void;
}) {
  const { visiblePages, onNavigate } = props;
  const home = NAVIGATION.find((item) => visiblePages.includes(item.id))?.id;

  const brand = (
    <>
      <img src="/tkeeper-logo.svg" width="32" height="32" alt="" />
      <span>
        TKeeper<span class="brand-hub">Hub</span>
      </span>
    </>
  );

  return (
    <>
      <MobileNavigation {...props} brand={brand} />
      <aside class="sidebar hub-sidebar sidebar-panel">
        <div class="sidebar-header">
          {home ? (
            <a
              class="brand"
              href={routePath(home)}
              onClick={(event) => follow(event, home, onNavigate)}
              aria-label="TKeeper Hub home"
            >
              {brand}
            </a>
          ) : (
            <div class="brand">{brand}</div>
          )}
        </div>
        <SidebarContent {...props} />
      </aside>
    </>
  );
}

function follow(event: MouseEvent, destination: Page, onNavigate: (page: Page) => void) {
  if (!isPlainClick(event)) return;

  event.preventDefault();

  onNavigate(destination);
}

export function SidebarContent({
  actor,
  page,
  visiblePages,
  waiting = 0,
  onNavigate,
  onSignOut,
  scope = 'nav',
  inlineAccount = false
}: Parameters<typeof Sidebar>[0] & { scope?: string; inlineAccount?: boolean }) {
  function renderItems(group?: (typeof NAVIGATION_GROUPS)[number]['id']) {
    return NAVIGATION.filter((item) => item.group === group).map((item) => {
      if (!visiblePages.includes(item.id)) {
        return (
          <ActionButton key={item.id} class="nav-item" reason={`You don’t have permission to open ${item.label}.`}>
            <Icon name={item.icon} size={20} />
            <span>{item.label}</span>
          </ActionButton>
        );
      }

      return (
        <a
          key={item.id}
          href={routePath(item.id)}
          onClick={(event) => follow(event, item.id, onNavigate)}
          class={`nav-item${page === item.id ? ' active' : ''}`}
          aria-current={page === item.id ? 'page' : undefined}
        >
          <Icon name={item.icon} size={20} />
          <span>{item.label}</span>
          {item.id === 'operations' && waiting > 0 && (
            <span class="nav-count" aria-label={`${waiting} awaiting action`}>
              {waiting}
            </span>
          )}
        </a>
      );
    });
  }

  return (
    <>
      <nav class="navigation" aria-label="Main navigation">
        {renderItems()}
        {NAVIGATION_GROUPS.map((group) => (
          <div class="nav-group" key={group.id} role="group" aria-labelledby={`${scope}-${group.id}`}>
            <h2 class="nav-group-label" id={`${scope}-${group.id}`}>
              {group.label}
            </h2>
            <div class="nav-group-items">{renderItems(group.id)}</div>
          </div>
        ))}
      </nav>
      <div class="sidebar-bottom">
        <AccountMenu actor={actor} onSignOut={onSignOut} inline={inlineAccount} />
      </div>
    </>
  );
}

function MobileNavigation({ brand, ...props }: Parameters<typeof Sidebar>[0] & { brand: ComponentChildren }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 761px)');

    const collapse = () => {
      if (desktop.matches) setOpen(false);
    };

    desktop.addEventListener('change', collapse);

    return () => desktop.removeEventListener('change', collapse);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [props.page]);

  const close = () => setOpen(false);

  return (
    <>
      <header class="mobile-app-header">
        <div class="brand">{brand}</div>
        <button
          class="button mobile-menu-button"
          type="button"
          onClick={(event) => {
            event.currentTarget.focus();
            setOpen(true);
          }}
          aria-haspopup="dialog"
          aria-controls="mobile-navigation"
          aria-expanded={open}
        >
          <Icon name="menu" size={20} />
          Menu
        </button>
      </header>
      {open && (
        <Modal
          id="mobile-navigation"
          title="Navigation"
          className="navigation-drawer"
          onClose={close}
          dismissOnBackdrop
        >
          <div class="sidebar-panel mobile-navigation-content">
            <SidebarContent
              {...props}
              scope="mobile-nav"
              inlineAccount
              onNavigate={(page) => {
                close();
                props.onNavigate(page);
              }}
              onSignOut={() => {
                close();
                props.onSignOut();
              }}
            />
          </div>
        </Modal>
      )}
    </>
  );
}
