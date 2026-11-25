import { useEffect, useRef, useState } from 'preact/hooks';
import { ApiError } from '../exception/ApiError.ts';
import { SessionRequired } from '../exception/SessionRequired.ts';
import { SignInFailure } from '../exception/SignInFailure.ts';
import type { Actor, Credentials, Hub } from '../model/hub.ts';
import type { AppRoute } from '../model/route.ts';
import type { BrowserSession, SignInActivation } from '../model/session.ts';
import { BrowserAuth } from '../service/BrowserAuth.ts';
import { LiveHub } from '../service/LiveHub.ts';
import { actor as decodeActor } from './json.ts';
import { readRoute, routePath } from './route.ts';

export function useHubSession(
  route: AppRoute,
  onRouteChange: (route: AppRoute) => void,
  onActivate: (accountChanged: boolean) => void
) {
  const [session, setSession] = useState<BrowserSession>({ state: 'loading' });

  const [hub, setHub] = useState<Hub>(() => new LiveHub(async () => {
    throw new SessionRequired();
  }));

  const [expired, setExpired] = useState(false);
  const [switchingAccount, setSwitchingAccount] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<Error | null>(null);

  const auth = useRef<BrowserAuth | null>(null);
  const authPending = useRef<AbortController | null>(null);

  const currentHub = useRef(hub);
  const currentActor = useRef<Actor | null>(null);

  const { page, selected, keyId } = route;

  useEffect(() => {
    void bootstrap();

    return () => {
      authPending.current?.abort();
      currentHub.current.close();
      auth.current?.close();
    };
  }, []);

  function startSignIn() {
    const client = auth.current;

    if (!client) {
      void bootstrap();

      return;
    }

    setSession({ state: 'loading' });

    void client.signIn(routePath(page, selected, keyId), false, true).catch(() => {
      setSession({ state: 'unavailable', error: new Error('Sign-in is unavailable. Try again.') });
    });
  }

  function signOut() {
    currentHub.current.close();
    currentActor.current = null;

    setExpired(false);
    setSession({ state: 'signed-out' });

    void auth.current?.signOut().catch(() => window.location.replace('/auth/signed-out'));
  }

  function switchAccount() {
    setSwitchingAccount(true);
    setExpired(true);

    void signInAgain(true);
  }

  function closeSwitchAccount() {
    if (!switchingAccount) return;

    setExpired(false);
    setAuthError(null);
  }

  async function bootstrap() {
    setSession({ state: 'loading' });

    try {
      const client = await BrowserAuth.load(requireSignIn);

      auth.current?.close();
      auth.current = client;

      if (page === 'auth-popup') {
        const url = window.location.href;

        history.replaceState(null, '', '/auth/popup');

        await client.popupCallback(url);

        return;
      }

      if (page === 'signed-out') {
        setSession({ state: 'signed-out' });

        return;
      }

      if (page === 'auth-callback') {
        const url = window.location.href;

        history.replaceState(null, '', '/auth/callback');

        const destination = await client.callback(url);

        history.replaceState(null, '', destination);
        onRouteChange(readRoute(window.location));
      } else {
        const path = routePath(page, selected, keyId);

        if (page !== 'not-found') history.replaceState(null, '', path);

        await client.signIn(path);

        return;
      }

      (await prepareActivation(client)).commit();
    } catch (failure) {
      if (failure instanceof SignInFailure) {
        history.replaceState(null, '', failure.returnTo);
        onRouteChange(readRoute(window.location));
      }

      setSession({
        state: 'unavailable',
        error: failure instanceof ApiError ? failure : new Error('Sign-in could not be completed. Try again.')
      });
    }
  }

  async function prepareActivation(
    client: BrowserAuth,
    signal?: AbortSignal,
    credentials: Credentials | null = null
  ): Promise<SignInActivation> {
    let candidate = credentials;
    const next = new LiveHub(
      () => (candidate ? Promise.resolve(candidate) : client.credentials()),
      fetch,
      requireSignIn
    );

    const cancel = () => {
      candidate = null;
      next.close();
    };

    try {
      const identity = decodeActor((await next.request('/v1/session', { signal })).body);

      signal?.throwIfAborted();

      return {
        cancel,
        commit: () => {
          candidate = null;

          const previous = currentActor.current;
          const sameAccount = previous?.issuer === identity.issuer && previous?.subject === identity.subject;

          if (sameAccount) {
            next.close();
          } else {
            currentHub.current.close();
            currentHub.current = next;
            setHub(next);
          }

          currentActor.current = identity;

          onActivate(Boolean(previous && !sameAccount));
          setSession({ state: 'authenticated', actor: identity });
          setExpired(false);
          setSwitchingAccount(false);
          setAuthError(null);
        }
      };
    } catch (failure) {
      cancel();

      throw failure;
    }
  }

  async function signInAgain(switchAccount = false) {
    if (authPending.current || !auth.current) return;

    const client = auth.current;
    const attempt = new AbortController();

    authPending.current = attempt;
    setAuthBusy(true);
    setAuthError(null);

    try {
      await client.signIn(
        routePath(page, selected, keyId),
        true,
        switchAccount,
        attempt.signal,
        (credentials) => prepareActivation(client, attempt.signal, credentials)
      );
    } catch (failure) {
      const currentAuthFailure =
        authPending.current === attempt &&
        !attempt.signal.aborted &&
        !(failure instanceof DOMException && failure.name === 'AbortError');

      if (currentAuthFailure) setAuthError(new Error('Could not sign in. Allow the sign-in window and try again.'));
    } finally {
      if (authPending.current === attempt) {
        authPending.current = null;
        setAuthBusy(false);
      }
    }
  }

  function cancelSignIn() {
    authPending.current?.abort();
    authPending.current = null;

    setAuthBusy(false);
    setAuthError(null);
  }

  function requireSignIn() {
    if (currentActor.current) {
      setSwitchingAccount(false);
      setExpired(true);
    }
  }

  return {
    hub,
    session,
    expired,
    switchingAccount,
    authBusy,
    authError,
    startSignIn,
    signInAgain,
    cancelSignIn,
    closeSwitchAccount,
    signOut,
    switchAccount
  };
}
