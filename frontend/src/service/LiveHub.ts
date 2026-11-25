import { MAX_RESPONSE_BYTES, REQUEST_TIMEOUT_MS, SSE_BOUNDARY, TOKEN_LIMIT, TOKEN_WHITESPACE } from '../constant/ui.ts';
import { ApiError } from '../exception/ApiError.ts';
import type { ApiResult, Credentials, Hub, Json, OperationEvent, RequestOptions } from '../model/hub.ts';
import { parseJson, text } from '../util/json.ts';
import { operationEvent } from '../util/events.ts';
import { HTTP_ERROR_MESSAGES } from '../constant/http.ts';
import { HUB_SESSION_HEADER } from '../constant/session.ts';
import { SessionRequired } from '../exception/SessionRequired.ts';
import { hubPath } from '../util/api-path.ts';
import { OPERATION_ROUTE_ID } from '../constant/route.ts';

export class LiveHub implements Hub {
  readonly example = false;

  private readonly credentials: () => Promise<Credentials>;
  private readonly fetcher: typeof fetch;
  private readonly onSessionRequired: () => void;

  private readonly session = new AbortController();

  constructor(
    credentials: () => Promise<Credentials>,
    fetcher: typeof fetch = fetch,
    onSessionRequired: () => void = () => {}
  ) {
    this.credentials = credentials;
    this.fetcher = fetcher.bind(globalThis);
    this.onSessionRequired = onSessionRequired;
  }

  async request(path: string, options: RequestOptions = {}): Promise<ApiResult> {
    path = hubPath(path);

    const method = options.method ?? 'GET';

    const signal = AbortSignal.any([
      this.session.signal,
      AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      ...(options.signal ? [options.signal] : [])
    ]);

    const headers = await this.headers('application/json');

    if (options.body !== undefined) headers.set('Content-Type', 'application/json');

    if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey);

    if (options.headers?.['If-Match']) headers.set('If-Match', options.headers['If-Match']);

    let response: Response;

    try {
      response = await this.fetcher(path, {
        method,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal
      });
    } catch {
      if (this.session.signal.aborted || options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');

      throw new ApiError(
        method === 'GET'
          ? 'Hub is unavailable. Check the connection.'
          : 'No response received. The outcome is unknown. Check the operation before starting another.',
        0,
        'TRANSPORT_FAILURE',
        method !== 'GET'
      );
    }

    if (sessionRequired(response)) await this.rejectSession(response, headers);

    let body: Json;

    try {
      body = await this.readBody(response);
    } catch {
      throw new ApiError(
        'The Hub response could not be read. Check the operation before starting another.',
        response.status,
        'INVALID_RESPONSE',
        method !== 'GET'
      );
    }

    if (!response.ok) {
      const error = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
      const code = text(error.error ?? error.code, 'REQUEST_REJECTED');
      const unknownOutcome = error.outcome === 'UNKNOWN';
      const message = code === 'REGISTRY_UNAVAILABLE'
        ? 'The authority registry request could not be completed.'
        : (HTTP_ERROR_MESSAGES[response.status] ?? 'Keeper rejected the request.');

      throw new ApiError(
        unknownOutcome
          ? 'The outcome is unknown. Check the operation before starting another.'
          : message,
        response.status,
        code,
        unknownOutcome,
        body
      );
    }

    const warning = response.headers.get('warning');

    return {
      status: response.status,
      body,
      etag: response.headers.get('etag'),
      warnings: warning ? [warning] : []
    };
  }

  async watch(
    operationId: string,
    afterVersion: number,
    onEvent: (event: OperationEvent) => void,
    signal: AbortSignal
  ): Promise<void> {
    if (!OPERATION_ROUTE_ID.test(operationId) || !Number.isSafeInteger(afterVersion)) {
      throw new Error('Invalid operation stream.');
    }

    if (afterVersion < 0) throw new Error('Invalid operation stream.');

    const path = hubPath(`/v1/operations/${encodeURIComponent(operationId)}/events`);
    const combined = AbortSignal.any([signal, this.session.signal]);

    let version = afterVersion;

    while (!combined.aborted) {
      try {
        const headers = await this.headers('text/event-stream');

        headers.set('Last-Event-ID', String(version));

        const response = await this.fetcher(path, {
          headers,
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          signal: combined
        });

        if (sessionRequired(response)) await this.rejectSession(response, headers);

        const invalidEventResponse =
          !response.ok || !response.headers.get('content-type')?.includes('text/event-stream') || !response.body;

        if (invalidEventResponse) {
          await response.body?.cancel();

          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let buffer = '';

        try {
          while (!combined.aborted) {
            const chunk = await reader.read();

            if (chunk.done) break;

            buffer += decoder.decode(chunk.value, { stream: true });

            if (buffer.length > 65_536) return;

            let boundary: RegExpExecArray | null;

            while ((boundary = SSE_BOUNDARY.exec(buffer)) !== null) {
              const event = operationEvent(buffer.slice(0, boundary.index));

              buffer = buffer.slice(boundary.index + boundary[0].length);

              const newOperationEvent = event && event.operationId === operationId && event.version > version;

              if (newOperationEvent) {
                version = event.version;
                onEvent(event);
              }
            }
          }
        } finally {
          await reader.cancel().catch(() => undefined);
        }
      } catch {
        if (combined.aborted) return;
      }

      if (combined.aborted) return;

      await new Promise<void>((resolve) => {
        const finish = () => {
          clearTimeout(timer);
          combined.removeEventListener('abort', finish);
          resolve();
        };

        const timer = setTimeout(finish, 2000);

        combined.addEventListener('abort', finish, { once: true });
      });
    }
  }

  close(): void {
    this.session.abort();
  }

  private async rejectSession(response: Response, sent: Headers): Promise<never> {
    await response.body?.cancel();
    await this.requireSession(sent);

    throw new SessionRequired();
  }

  private async requireSession(sent: Headers): Promise<void> {
    if (this.session.signal.aborted) return;

    try {
      const current = await this.credentials();

      if (sent.get('authorization') !== `Bearer ${current.accessToken}`) return;
    } catch {}

    if (!this.session.signal.aborted) this.onSessionRequired();
  }

  private async headers(accept: string): Promise<Headers> {
    if (this.session.signal.aborted) throw new DOMException('Aborted', 'AbortError');

    let credentials: Credentials;

    try {
      credentials = await this.credentials();
    } catch (failure) {
      if (failure instanceof SessionRequired) this.onSessionRequired();

      throw failure;
    }

    const token = credentials.accessToken;
    const invalidAccessToken = !token || token.length > TOKEN_LIMIT || TOKEN_WHITESPACE.test(token);

    if (invalidAccessToken) {
      this.onSessionRequired();

      throw new SessionRequired();
    }

    if (this.session.signal.aborted) throw new DOMException('Aborted', 'AbortError');

    return new Headers({ Accept: accept, Authorization: `Bearer ${token}` });
  }

  private async readBody(response: Response): Promise<Json> {
    if (!response.body || response.status === 204) return null;

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let size = 0;
    let input = '';

    try {
      while (true) {
        const chunk = await reader.read();

        if (chunk.done) break;

        size += chunk.value.byteLength;

        if (size > MAX_RESPONSE_BYTES) throw new Error('Response too large');

        input += decoder.decode(chunk.value, { stream: true });
      }

      input += decoder.decode();

      if (!input) return null;

      return parseJson(input, MAX_RESPONSE_BYTES);
    } finally {
      await reader.cancel().catch(() => undefined);
    }
  }
}

function sessionRequired(response: Response): boolean {
  return response.status === 401 && response.headers.get(HUB_SESSION_HEADER) === 'required';
}
