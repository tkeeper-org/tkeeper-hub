import {
  ErrorResponse,
  InMemoryWebStorage,
  UserManager,
  WebStorageStateStore,
  type UserManagerSettings
} from 'oidc-client-ts';
import {
  AUTH_CALLBACK_PATH,
  AUTH_CONFIG_LIMIT,
  AUTH_POPUP_PATH,
  AUTH_REQUEST_TIMEOUT_SECONDS,
  AUTH_TRANSACTION_PREFIX,
  SIGNED_OUT_PATH,
  TOKEN_RENEW_WINDOW_SECONDS
} from '../constant/session.ts';
import { SessionRequired } from '../exception/SessionRequired.ts';
import { SignInFailure } from '../exception/SignInFailure.ts';
import type { Credentials } from '../model/hub.ts';
import type { BrowserAuthConfig, SignInActivation } from '../model/session.ts';
import { browserAuthConfig, safeReturnRoute } from '../util/auth.ts';
import { parseJson } from '../util/json.ts';

export function browserAuthSettings(
  config: BrowserAuthConfig,
  origin: string,
  transactionStorage: Storage
): UserManagerSettings {
  return {
    authority: config.issuer,
    client_id: config.clientId,
    response_type: 'code',
    response_mode: 'query',
    scope: config.scopes.join(' '),
    redirect_uri: origin + AUTH_CALLBACK_PATH,
    popup_redirect_uri: origin + AUTH_POPUP_PATH,
    post_logout_redirect_uri: origin + SIGNED_OUT_PATH,
    metadata: {
      issuer: config.issuer,
      authorization_endpoint: config.authorizationEndpoint,
      token_endpoint: config.tokenEndpoint,
      jwks_uri: config.jwksUri,
      ...(config.endSessionEndpoint ? { end_session_endpoint: config.endSessionEndpoint } : {}),
      ...(config.revocationEndpoint ? { revocation_endpoint: config.revocationEndpoint } : {})
    },
    stateStore: new WebStorageStateStore({ store: transactionStorage, prefix: AUTH_TRANSACTION_PREFIX }),
    userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
    automaticSilentRenew: false,
    monitorSession: false,
    loadUserInfo: false,
    disablePKCE: false,
    requestTimeoutInSeconds: AUTH_REQUEST_TIMEOUT_SECONDS,
    silentRequestTimeoutInSeconds: AUTH_REQUEST_TIMEOUT_SECONDS,
    fetchRequestCredentials: 'omit',
    staleStateAgeInSeconds: 600
  };
}

export class BrowserAuth {
  private readonly config: BrowserAuthConfig;
  private readonly settings: () => UserManagerSettings;
  private readonly managerFactory: (settings: UserManagerSettings) => UserManager;
  private readonly onRequired: () => void;

  private manager: UserManager;
  private renewing: { manager: UserManager; promise: Promise<void> } | null = null;

  private popup: AbortController | null = null;
  private closed = false;

  constructor(
    config: BrowserAuthConfig,
    origin: string,
    storage: Storage,
    onRequired: () => void,
    managerFactory: (settings: UserManagerSettings) => UserManager = (settings) => new UserManager(settings)
  ) {
    this.config = config;
    this.managerFactory = managerFactory;
    this.settings = () => browserAuthSettings(config, origin, storage);
    this.onRequired = onRequired;

    this.manager = managerFactory(this.settings());
    this.watchExpiry(this.manager);
  }

  static async load(onRequired: () => void): Promise<BrowserAuth> {
    const response = await fetch('/auth/config', {
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(20_000)
    });

    if (!response.ok) throw new Error('Sign-in is unavailable. Try again shortly.');

    const input = await response.text();

    return new BrowserAuth(
      browserAuthConfig(parseJson(input, AUTH_CONFIG_LIMIT)),
      window.location.origin,
      window.sessionStorage,
      onRequired
    );
  }

  async credentials(): Promise<Credentials> {
    if (this.closed) throw this.required();

    const manager = this.manager;

    let user = await manager.getUser();

    if (!user) throw this.required();

    if ((user.expires_in ?? 0) <= TOKEN_RENEW_WINDOW_SECONDS) {
      await this.renew();

      user = await manager.getUser();
    }

    if (manager !== this.manager) return this.credentials();

    if (this.closed) throw this.required();

    if (!user || user.expired) throw this.required();

    if (!user.access_token || user.token_type.toLowerCase() !== 'bearer') throw this.required();

    return { accessToken: user.access_token };
  }

  signIn(
    returnTo: string,
    popup = false,
    switchAccount = false,
    signal?: AbortSignal,
    beforeCommit?: (credentials: Credentials) => Promise<SignInActivation>
  ): Promise<unknown> {
    const args = {
      state: { returnTo: safeReturnRoute(returnTo) },
      nonce: crypto.randomUUID(),
      ...(switchAccount ? { prompt: 'login' } : {})
    };

    if (!popup) return this.manager.signinRedirect(args);

    if (signal?.aborted) return Promise.reject(signal.reason);

    this.popup?.abort();

    const controller = new AbortController();
    const popupSignal = AbortSignal.any([controller.signal, ...(signal ? [signal] : [])]);

    this.popup = controller;

    const next = this.managerFactory(this.settings());
    let activation: SignInActivation | undefined;

    return next
      .signinPopup({ ...args, popupSignal, popupAbortOnClose: true })
      .then(async (user) => {
        if (popupSignal.aborted || this.popup !== controller) throw new DOMException('Sign-in canceled', 'AbortError');

        if (this.closed) {
          void next.removeUser();

          throw this.required();
        }

        activation = await beforeCommit?.({ accessToken: user.access_token });

        if (popupSignal.aborted || this.popup !== controller) throw new DOMException('Sign-in canceled', 'AbortError');

        if (this.closed) throw this.required();

        const previous = this.manager;

        this.manager = next;
        this.renewing = null;
        this.watchExpiry(next);

        activation?.commit();

        previous.stopSilentRenew();
        void previous.removeUser();

        return user;
      })
      .catch((failure) => {
        activation?.cancel();

        next.stopSilentRenew();
        void next.removeUser();

        if (popupSignal.aborted) throw new DOMException('Sign-in canceled', 'AbortError');

        if (failure instanceof Error && failure.message === 'Popup closed by user') {
          throw new DOMException('Sign-in canceled', 'AbortError');
        }

        throw failure;
      })
      .finally(() => {
        if (this.popup === controller) this.popup = null;
      });
  }

  async callback(url: string): Promise<string> {
    try {
      const user = await this.manager.signinRedirectCallback(url);

      const state = user.state as { returnTo?: unknown } | undefined;

      return safeReturnRoute(state?.returnTo);
    } catch (failure) {
      if (failure instanceof ErrorResponse) {
        const state = failure.state as { returnTo?: unknown } | undefined;

        throw new SignInFailure(safeReturnRoute(state?.returnTo));
      }

      throw failure;
    }
  }

  popupCallback(url: string): Promise<void> {
    return this.manager.signinPopupCallback(url);
  }

  async signOut(): Promise<void> {
    this.closed = true;
    this.popup?.abort();

    try {
      if (this.config.revocationEndpoint) await this.manager.revokeTokens(['refresh_token', 'access_token']);
    } catch {}

    await this.manager.removeUser();

    if (this.config.endSessionEndpoint) {
      await this.manager.signoutRedirect();
    } else {
      window.location.replace(SIGNED_OUT_PATH);
    }
  }

  close(): void {
    this.closed = true;
    this.popup?.abort();
    this.manager.stopSilentRenew();
    void this.manager.removeUser();
  }

  private async renew(): Promise<void> {
    if (this.closed) throw this.required();

    const manager = this.manager;

    if (this.renewing?.manager === manager) return this.renewing.promise;

    const user = await manager.getUser();

    if (manager !== this.manager) return;

    if (!user?.refresh_token) {
      if (!user || user.expired) throw this.required();

      return;
    }

    if (this.renewing?.manager === manager) return this.renewing.promise;

    const promise = manager
      .signinSilent()
      .then(() => undefined)
      .catch(async () => {
        await manager.removeUser();

        if (manager === this.manager) throw this.required();
      })
      .finally(() => {
        if (this.renewing?.promise === promise) this.renewing = null;
      });

    this.renewing = { manager, promise };

    return promise;
  }

  private watchExpiry(manager: UserManager): void {
    const renew = () => {
      if (this.closed || manager !== this.manager) return;

      void this.renew().catch(() => {
        if (!this.closed && manager === this.manager) this.onRequired();
      });
    };

    manager.events.addAccessTokenExpired(renew);
    manager.events.addAccessTokenExpiring(renew);
  }

  private required(): SessionRequired {
    return new SessionRequired();
  }
}
