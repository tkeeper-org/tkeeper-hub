import { AppearanceControl } from '../common/AppearanceControl.tsx';
import { ErrorNotice, Loading } from '../common/Feedback.tsx';

export function SignInPage({
  loading = false,
  error = null,
  signedOut = false,
  onSignIn
}: {
  loading?: boolean;
  error?: Error | null;
  signedOut?: boolean;
  onSignIn: () => void;
}) {
  return (
    <div class="app-shell">
      <div class="workspace">
        <main class="main-content">
          <section class="content-inner invitation-page">
            <header class="page-head">
              <h1>{signedOut ? 'You’re signed out' : 'Sign in to TKeeper'}</h1>
              <AppearanceControl compact />
            </header>
            {loading ? (
              <Loading />
            ) : (
              <>
                <ErrorNotice error={error} />
                <button type="button" class="button primary" onClick={onSignIn}>
                  {error ? 'Try again' : 'Sign in'}
                </button>
              </>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
