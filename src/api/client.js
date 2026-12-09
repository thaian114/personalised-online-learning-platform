// Single HTTP client for the whole frontend.
// - Base URL: VITE_API_URL (absolute, for a separately hosted API) or same-origin "/api".
// - Auth: signed Bearer token from POST /auth/login|register|demo, kept in localStorage.
// - Errors: always throws ApiError with the server's message, so pages can show it directly.

const BASE = String(import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'luma-token';

let unauthorizedHandler = null;

export class ApiError extends Error {
  constructor(message, status = 0, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage blocked: the session lasts until reload.
  }
}

/** Called when an authenticated request returns 401 (expired/invalid token). */
export function onUnauthorized(handler) {
  unauthorizedHandler = handler;
}

function isBinary(body) {
  return (
    body instanceof Blob ||
    body instanceof ArrayBuffer ||
    (typeof File !== 'undefined' && body instanceof File)
  );
}

export async function request(path, { method = 'GET', body, headers = {}, raw = false, signal } = {}) {
  const token = getToken();
  const init = {
    method,
    signal,
    headers: {
      ...(body !== undefined && !isBinary(body) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  };
  if (body !== undefined) init.body = isBinary(body) ? body : JSON.stringify(body);

  let response;
  try {
    response = await fetch(BASE + path, init);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.', 0);
  }

  if (response.status === 401 && token && unauthorizedHandler) unauthorizedHandler();

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(data?.message || `Lỗi ${response.status}`, response.status, data?.details);
  }
  // raw: caller handles the body itself (file downloads, full auth payloads)
  if (raw) return response;
  return response.json().catch(() => null);
}

/** Most endpoints answer { success, data }; a few answer the object directly. */
export function unwrap(payload) {
  return payload && typeof payload === 'object' && 'data' in payload ? payload.data : payload;
}

export const api = {
  get: (path, options) => request(path, options).then(unwrap),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }).then(unwrap),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }).then(unwrap),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }).then(unwrap),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }).then(unwrap),
  raw: request,
};

/** Download an authenticated file (e.g. a submission) and open/save it in the browser. */
export async function openProtectedFile(url, filename) {
  const path = url.startsWith(BASE) ? url.slice(BASE.length) : url.replace(/^\/api/, '');
  const response = await request(path, { raw: true });
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  if (blob.type === 'application/pdf') anchor.target = '_blank';
  else anchor.download = filename || 'file';
  anchor.rel = 'noopener';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

/** Public file URL (lesson videos) — usable directly in <video src>. */
export function fileUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//.test(url)) return url;
  return BASE + url.replace(/^\/api/, '');
}
