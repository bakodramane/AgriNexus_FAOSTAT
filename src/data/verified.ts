// Verified JSON fetching (R-REL-01, R-REL-03, R-SEC-01). Every release file is checked against the
// SHA-256 and byte size its manifest records before it is parsed; the manifest itself is checked
// against the hash in current.json. A stale cache, a half-deployed release, or a tampered file
// therefore fails closed instead of mixing data from two releases.

/** Why a data request failed. Messages are for logs; the UI chooses its own words from the code. */
export type DataErrorCode =
  | 'network'
  | 'http'
  | 'integrity'
  | 'invalid'
  | 'mixed_release'
  | 'unsupported_version'
  | 'insecure_context'
  | 'not_in_release'
  | 'aborted';

export class DataError extends Error {
  readonly code: DataErrorCode;
  constructor(code: DataErrorCode, message: string) {
    super(message);
    this.name = 'DataError';
    this.code = code;
  }
}

export function isAbort(err: unknown): boolean {
  return (
    (err instanceof DataError && err.code === 'aborted') ||
    (typeof err === 'object' && err !== null && (err as { name?: unknown }).name === 'AbortError')
  );
}

/** The browser's fetch by default; tests pass their own. */
export type Fetcher = (url: string, init: { signal?: AbortSignal; cache?: RequestCache }) => Promise<Response>;

export const defaultFetcher: Fetcher = (url, init) => fetch(url, { ...init, credentials: 'same-origin' });

export interface Expected {
  sha256: string;
  bytes: number;
}

/** Same-origin relative file paths only: the manifest schema's pattern, checked again before use. */
const SAFE_PATH = /^(?!.*\.\.)[a-z0-9][a-z0-9._/-]*\.json$/;

export function joinPath(base: string, path: string): string {
  if (!SAFE_PATH.test(path)) throw new DataError('invalid', `unsafe path in release: ${path}`);
  return `${base}${path}`;
}

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    // crypto.subtle exists only in secure contexts (https, or localhost).
    throw new DataError('insecure_context', 'cannot verify data files outside a secure context');
  }
  const digest = await subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Fetch a JSON document. With `expected`, its bytes must match the recorded size and SHA-256 before
 * it is parsed. Text must be valid UTF-8. `expected` may still be arriving (a shard's hash comes from
 * its series index, fetched alongside, ADR 0006): it is awaited once the bytes are in, so the two
 * requests overlap, and a failure to get it fails the request.
 */
export async function fetchJson(
  fetcher: Fetcher,
  url: string,
  expectedOrPending: Expected | null | Promise<Expected>,
  signal?: AbortSignal,
  cache: RequestCache = 'default',
): Promise<{ json: unknown; sha256: string }> {
  let res: Response;
  try {
    res = await fetcher(url, signal ? { signal, cache } : { cache });
  } catch (err) {
    if (isAbort(err)) throw new DataError('aborted', `aborted: ${url}`);
    throw new DataError('network', `network error for ${url}`);
  }
  if (!res.ok) throw new DataError('http', `HTTP ${res.status} for ${url}`);
  let bytes: ArrayBuffer;
  try {
    bytes = await res.arrayBuffer();
  } catch (err) {
    if (isAbort(err)) throw new DataError('aborted', `aborted: ${url}`);
    throw new DataError('network', `body could not be read for ${url}`);
  }
  const expected = await expectedOrPending;
  if (expected && bytes.byteLength !== expected.bytes) {
    throw new DataError('integrity', `size of ${url} differs from the manifest`);
  }
  const sha256 = await sha256Hex(bytes);
  if (expected && sha256 !== expected.sha256) {
    throw new DataError('integrity', `hash of ${url} differs from the manifest`);
  }
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new DataError('invalid', `${url} is not valid UTF-8`);
  }
  try {
    return { json: JSON.parse(text) as unknown, sha256 };
  } catch {
    throw new DataError('invalid', `${url} is not valid JSON`);
  }
}
