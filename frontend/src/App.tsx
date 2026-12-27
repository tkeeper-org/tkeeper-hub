import { useEffect, useState } from 'preact/hooks';
import { NAVIGATION, POLL_INTERVAL_MS } from './constant/ui.ts';
import type { Hub, Operation, Page } from './model/hub.ts';
import { InvitationEnrollment } from './component/approver/InvitationEnrollment.tsx';
import { operationPage } from './util/json.ts';
import { readRoute, routePath } from './util/route.ts';
import { useHubSession } from './util/useHubSession.ts';
import { useResource } from './util/useResource.ts';
import { OperationSidebar } from './component/common/Sidebar.tsx';
import { ConfirmationHost } from './component/common/ConfirmationHost.tsx';
import { canNavigate, confirmDiscard } from './util/confirmation.ts';
import { Empty, Loading, ErrorNotice } from './component/common/Feedback.tsx';
import { KeysPage } from './component/key/KeysPage.tsx';
import { OperationsPage } from './component/operation/OperationsPage.tsx';
import { ApproversPage } from './component/approver/ApproversPage.tsx';
import { SystemPage } from './component/system/SystemPage.tsx';
import { PoliciesPage } from './component/policy/PoliciesPage.tsx';
import { AssignedAuthorityPage } from './component/policy/AssignedAuthorityPage.tsx';
import { SigningPage } from './component/workspace/SigningPage.tsx';
import { InventoryPage } from './component/workspace/InventoryPage.tsx';
import { AuditPage } from './component/audit/AuditPage.tsx';
import { IntegrationsPage } from './component/integration/IntegrationsPage.tsx';
import { SignInPage } from './component/session/SignInPage.tsx';
import { SessionExpired } from './component/session/SessionExpired.tsx';
import type { RuntimeAccess } from './model/access.ts';
import { NO_ACCESS } from './constant/access.ts';
import { runtimeAccess, visiblePages } from './util/access.ts';
import { RuntimeAccessContext } from './util/useAccess.ts';

export function App() {
  const [route, setRoute] = useState(() => readRoute(window.location));
  const [view, setView] = useState(0);
  const [knownAccess, setKnownAccess] = useState<{ hub: Hub; access: RuntimeAccess } | null>(null);

  const auth = useHubSession(route, setRoute, onActivate);
  const { hub, session } = auth;

  const { page, selected, keyId: assignedKeyId } = route;
  const signedIn = session.state === 'authenticated';

  const capability = useResource(hub, signedIn ? '/v1/capabilities' : '', runtimeAccess, POLL_INTERVAL_MS);

  const access = capability.data ?? (knownAccess?.hub === hub ? knownAccess.access : null);
  const pages = access ? visiblePages(access) : [];

  if (!pages.includes('operations')) pages.unshift('operations');

  const operations = useResource(
    hub,
    !signedIn || page === 'invite' ? '' : '/v1/operations?view=needs_approval&limit=1',
    operationPage,
    POLL_INTERVAL_MS
  );

  useEffect(() => {
    if (capability.data) setKnownAccess({ hub, access: capability.data });
  }, [hub, capability.data]);

  useEffect(() => {
    const pageUnavailable = access && page !== 'invite' && page !== 'not-found' && page !== 'operations' && !access.pages[page];

    if (pageUnavailable) {
      const next = pages.includes('operations') ? 'operations' : pages[0];

      if (next) {
        history.replaceState(null, '', routePath(next));
        setRoute({ page: next, selected: null });
      }
    }
  }, [access, page]);

  useEffect(() => {
    const restore = () => {
      const next = readRoute(window.location);
      const sameLocation = next.page === page && next.selected === selected && next.keyId === assignedKeyId;

      if (sameLocation) return;

      if (canNavigate()) {
        setRoute(next);

        return;
      }

      history.replaceState(null, '', routePath(page, selected, assignedKeyId));
      void confirmDiscard().then((accepted) => {
        if (accepted) commitRoute(next.page, next.selected, next.keyId);
      });
    };

    window.addEventListener('popstate', restore);
    window.addEventListener('hashchange', restore);

    return () => {
      window.removeEventListener('popstate', restore);
      window.removeEventListener('hashchange', restore);
    };
  }, [page, selected, assignedKeyId]);

  useEffect(() => {
    document.title = `${NAVIGATION.find((item) => item.id === page)?.label ?? (page === 'invite' ? 'Register passkey' : 'Sign in')} · TKeeper`;
    window.scrollTo({ top: 0 });
  }, [page, selected, assignedKeyId]);

  function onActivate(accountChanged: boolean) {
    if (accountChanged) setView((value) => value + 1);

    capability.reload();
  }

  function guard(action: () => void) {
    if (canNavigate()) {
      action();

      return;
    }

    void confirmDiscard().then((accepted) => {
      if (accepted) action();
    });
  }

  function commitRoute(next: Page, selectedId: string | null = null, keyId?: string) {
    history.pushState(null, '', routePath(next, selectedId, keyId));
    setRoute({ page: next, selected: selectedId, ...(keyId ? { keyId } : {}) });
  }

  function openOperation(value: Operation) {
    commitRoute('operations', value.operationId);
    operations.reload();
  }

  function navigate(value: Page) {
    guard(() => {
      if (value === page) setView((previous) => previous + 1);

      commitRoute(value);
    });
  }

  if (!signedIn)
    return (
      <SignInPage
        loading={session.state === 'loading'}
        signedOut={session.state === 'signed-out'}
        error={session.state === 'unavailable' ? session.error : null}
        onSignIn={auth.startSignIn}
      />
    );

  const identity = session.actor;

  return (
    <RuntimeAccessContext.Provider value={access ?? NO_ACCESS}>
      <div class="app-shell">
        <a
          class="skip-link"
          href="#content"
          onClick={(event) => {
            event.preventDefault();
            document.getElementById('content')?.focus();
          }}
        >
          Skip to content
        </a>
        {page !== 'invite' && (
          <OperationSidebar
            actor={identity}
            page={page}
            visiblePages={pages}
            operations={operations.data?.items ?? []}
            pendingCount={operations.data?.pendingCount ?? 0}
            serverTime={access?.serverTime}
            onResume={operations.reload}
            onNavigate={navigate}
            onSignOut={() => guard(auth.signOut)}
          />
        )}
        <div class="workspace">
          <main class="main-content" id="content" tabIndex={-1}>
            <div
              class="content-inner"
              key={`${view}-${page}${page === 'policies' ? `-${selected}-${assignedKeyId ?? ''}` : ''}`}
            >
              <ErrorNotice error={capability.error} />
              {capability.error && (
                <button class="button" onClick={capability.reload}>
                  Check available actions
                </button>
              )}
              {!access && page !== 'operations' && !capability.error && <Loading />}
              {page === 'operations' && (
                <OperationsPage
                  hub={hub}
                  reload={operations.reload}
                  selected={selected}
                  onSelect={(id) => commitRoute('operations', id)}
                />
              )}
              {access && (
                <>
                  {page === 'invite' &&
                    (selected ? (
                      <InvitationEnrollment hub={hub} token={selected} onDone={() => commitRoute('operations')} />
                    ) : (
                      <Empty title="Invitation unavailable">Ask your administrator for a new invitation.</Empty>
                    ))}
                  {page === 'keys' && access.pages.keys && (
                    <KeysPage
                      hub={hub}
                      onOperation={openOperation}
                      initialKeyId={selected ?? undefined}
                      onSelectKey={(id) => guard(() => commitRoute('keys', id))}
                      onOpenAuthority={(id, keyId) => guard(() => commitRoute('policies', id, keyId))}
                    />
                  )}
                  {page === 'policies' &&
                    access.pages.policies &&
                    (selected && assignedKeyId ? (
                      <AssignedAuthorityPage
                        hub={hub}
                        keyId={assignedKeyId}
                        authorityId={selected}
                        onBack={() => commitRoute('keys', assignedKeyId)}
                      />
                    ) : (
                      <PoliciesPage
                        hub={hub}
                        onConnect={() => guard(auth.switchAccount)}
                        initialAuthorityId={selected ?? undefined}
                        onLibrary={() => commitRoute('policies')}
                      />
                    ))}
                  {page === 'signing' && access.pages.signing && <SigningPage hub={hub} onOperation={openOperation} />}
                  {page === 'approvers' && access.pages.approvers && (
                    <ApproversPage hub={hub} onOperation={openOperation} />
                  )}
                  {page === 'inventory' && access.pages.inventory && <InventoryPage hub={hub} />}
                  {page === 'audit' && access.pages.audit && <AuditPage hub={hub} />}
                  {page === 'integrations' && access.pages.integrations && <IntegrationsPage hub={hub} />}
                  {page === 'system' && access.pages.system && (
                    <SystemPage hub={hub} />
                  )}
                  {page === 'not-found' && <Empty title="Page not found">Choose a section from the navigation.</Empty>}
                </>
              )}
            </div>
          </main>
        </div>
        {auth.expired && (
          <SessionExpired
            busy={auth.authBusy}
            error={auth.authError}
            switching={auth.switchingAccount}
            onClose={auth.closeSwitchAccount}
            onSignIn={() => void auth.signInAgain(auth.switchingAccount)}
            onCancel={auth.cancelSignIn}
            onSignOut={() => guard(auth.signOut)}
          />
        )}

        <ConfirmationHost />
      </div>
    </RuntimeAccessContext.Provider>
  );
}
