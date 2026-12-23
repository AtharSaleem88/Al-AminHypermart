import { Injectable, InjectionToken, inject } from '@angular/core';
import { RequestLoadingService } from './request-loading.service';

// Same-origin /api routing mirrors the admin portal. Override this token for a separate HTTPS API host.
export const CUSTOMER_API_BASE_URL = new InjectionToken<string>('CUSTOMER_API_BASE_URL', { providedIn: 'root', factory: () => '/api' });
export const STORE_UNAVAILABLE = 'Our store is temporarily unavailable. Please try again in a few minutes.';
export class CustomerApiError extends Error {
  constructor(message: string, readonly status: number, readonly code = '') { super(message); }
}
/** Customer-safe text for a failed page load; never shows a script or server error. */
export function loadErrorMessage(error: unknown): string { return error instanceof CustomerApiError ? error.message : STORE_UNAVAILABLE; }
@Injectable({ providedIn: 'root' })
export class CustomerApiService {
  private readonly baseUrl = inject(CUSTOMER_API_BASE_URL);
  private readonly loading = inject(RequestLoadingService);
  /** A quiet request shows no loading screen; the page gives its own sign. */
  async request<T>(path: string, body?: object, token?: string, method = 'POST', signal?: AbortSignal, quiet = false): Promise<T> {
    const finish=quiet?()=>{}:this.loading.begin();
    try {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/${path}`, {
        method, headers: { 'Content-Type': 'application/json', 'X-Client-Db': 'ALAmin', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}), credentials: 'omit', cache: 'no-store', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(path==='checkout/place'?60000:20000)]) : AbortSignal.timeout(path==='checkout/place'?60000:20000),
      });
    } catch { throw new CustomerApiError('Could not connect to Al-Amin. Please check your connection and try again.', 0); }
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      // Wrong addresses, non-API pages and server faults are ours to fix, so their wording is not shown to customers.
      const serverMessage = data?.message || data?.Message;
      if ((response.status === 404 && (data === null || serverMessage === 'No API matches this address and method.')) || response.status === 405 || (response.status >= 500 && !(response.status === 503 && serverMessage)))
        throw new CustomerApiError(STORE_UNAVAILABLE, response.status, 'service_unavailable');
      const validation = data?.errors ? Object.values(data.errors).flat().join(' ') : '';
      const message = serverMessage || validation || (response.status === 429 ? 'Too many attempts. Please wait a minute and try again.' : 'Your request could not be completed. Please try again.');
      throw new CustomerApiError(message, response.status, data?.code ?? '');
    }
    if (data === null) throw new CustomerApiError(STORE_UNAVAILABLE, response.status, 'service_unavailable');
    return data as T;
    } finally { finish(); }
  }
}
