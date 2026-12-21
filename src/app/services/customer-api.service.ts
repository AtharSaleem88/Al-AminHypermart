import { Injectable, InjectionToken, inject } from '@angular/core';
import { RequestLoadingService } from './request-loading.service';

// Same-origin /api routing mirrors the admin portal. Override this token for a separate HTTPS API host.
export const CUSTOMER_API_BASE_URL = new InjectionToken<string>('CUSTOMER_API_BASE_URL', { providedIn: 'root', factory: () => '/api' });
export class CustomerApiError extends Error {
  constructor(message: string, readonly status: number, readonly code = '') { super(message); }
}
@Injectable({ providedIn: 'root' })
export class CustomerApiService {
  private readonly baseUrl = inject(CUSTOMER_API_BASE_URL);
  private readonly loading = inject(RequestLoadingService);
  async request<T>(action: string, body?: object, token?: string, method = 'POST', scope: 'CustomerAuth' | 'Storefront' | 'landing-page' = 'CustomerAuth', signal?: AbortSignal): Promise<T> {
    const finish=this.loading.begin();
    try {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/${scope}/${action}`, {
        method, headers: { 'Content-Type': 'application/json', 'X-Client-Db': 'ALAmin', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}), credentials: 'omit', cache: 'no-store', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(action==='Checkout/Place'?60000:20000)]) : AbortSignal.timeout(action==='Checkout/Place'?60000:20000),
      });
    } catch { throw new CustomerApiError('Could not connect to Al-Amin. Please check your connection and try again.', 0); }
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const validation = data?.errors ? Object.values(data.errors).flat().join(' ') : '';
      const message = data?.message || data?.Message || validation || (response.status === 429 ? 'Too many attempts. Please wait a minute and try again.' : 'Your request could not be completed. Please try again.');
      throw new CustomerApiError(message, response.status, data?.code ?? '');
    }
    if (data === null) throw new CustomerApiError('The account server returned an unexpected response. Please try again.', response.status);
    return data as T;
    } finally { finish(); }
  }
}
