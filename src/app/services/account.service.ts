import { Injectable, afterNextRender, inject, signal, DestroyRef } from '@angular/core';
import { CustomerApiError, CustomerApiService } from './customer-api.service';

export interface AccountProfile { id: string; name: string; email: string; phone: string; address: string; city: string; }
export interface OtpChallenge { expiresAt: string; serverTime: string; expiresInSeconds: number; }
/** The saved address in one line. The mobile app can still save the city separately. */
export function accountAddress({ address, city }: Pick<AccountProfile, 'address' | 'city'>): string {
  return city && !address.toLowerCase().includes(city.toLowerCase()) ? [address, city].filter(Boolean).join(', ') : address;
}
interface SessionTokens { accessToken: string; expires: string; refreshToken?: string | null; refreshTokenExpires?: string | null; }
interface CustomerSession extends SessionTokens { user: AccountProfile; }
interface SavedSession extends SessionTokens { customerId?: string; }
/** Renew slightly early so a token cannot expire while its request is on the way. */
const RENEW_BEFORE = 30000;
const SESSION_ENDED = 'Your session has ended. Please sign in again.';
@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly api = inject(CustomerApiService);
  private readonly sessionKey = 'al_amin_customer_session_v2';
  private session: SavedSession | null = null;
  private renewal?: Promise<boolean>;
  private expiryTimer?: ReturnType<typeof setTimeout>;
  private revision = 0;
  readonly user = signal<AccountProfile | null>(null);
  readonly ready = signal(false);
  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.expiryTimer));
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const listener = (event: StorageEvent) => { if (event.key === this.sessionKey) void this.followOtherTab(); };
      window.addEventListener('storage', listener);
      destroy.onDestroy(() => window.removeEventListener('storage', listener));
      void this.restore();
    });
  }
  private async restore(): Promise<void> {
    const revision = this.revision;
    try {
      // Remove the old browser-only credential database; it is never used for real authentication.
      localStorage.removeItem('al_amin_accounts_preview_v1');
      localStorage.removeItem('al_amin_order_history_preview_v1');
      sessionStorage.removeItem('al_amin_demo_order_v1');
      sessionStorage.removeItem('al_amin_account_session_v1');
      const saved = this.read();
      if (!saved) return;
      if (saved.refreshToken) { await this.open(saved, revision); return; }
      if (this.isDue(saved, 0)) { this.clear(); return; }
      const profile = await this.api.request<AccountProfile>('customers/me', undefined, saved.accessToken, 'GET');
      if (revision === this.revision) this.accept({ ...saved, user: profile });
    } catch (error) {
      // A connection problem must not end a session that can still be renewed on the next visit.
      if (revision === this.revision && (!this.read()?.refreshToken || this.isUnauthorized(error))) this.clear();
    }
    finally { this.ready.set(true); }
  }
  /** Loads the customer behind a renewable session, renewing it first when its access token is due. */
  private async open(saved: SavedSession, revision: number): Promise<void> {
    this.session = saved;
    try {
      if (this.isDue(saved)) { await this.renew(saved.accessToken); return; }
      try {
        const profile = await this.api.request<AccountProfile>('customers/me', undefined, saved.accessToken, 'GET');
        if (revision === this.revision) this.accept({ ...saved, user: profile });
      } catch (error) {
        if (!this.isUnauthorized(error) || revision !== this.revision) throw error;
        await this.renew(saved.accessToken);
      }
    } finally { if (!this.user()) this.session = null; }
  }
  /** Another tab signed in, signed out or renewed the shared session. */
  private async followOtherTab(): Promise<void> {
    const saved = this.read();
    if (!saved) { if (this.session?.refreshToken) this.clear(); return; }
    const user = this.user();
    if (user && saved.customerId === user.id) {
      this.session = saved;
      try {
        // The other tab may have changed the account email, which checkout has to match.
        const profile = await this.api.request<AccountProfile>('customers/me', undefined, saved.accessToken, 'GET');
        if (this.session === saved && profile.email !== user.email) this.user.set(profile);
      } catch { /* The profile shown stays as it was. */ }
      return;
    }
    try { await this.open(saved, this.revision); } catch { /* The next page load tries again. */ }
  }
  async authenticatedRequest<T>(path:string, body?:object, method='POST'): Promise<T> {
    if (!this.session) return this.api.request<T>(path,body,undefined,method);
    if (this.session.refreshToken && this.isDue(this.session) && !await this.renew(this.session.accessToken)) throw new CustomerApiError(SESSION_ENDED, 401);
    const token = this.session?.accessToken;
    try { return await this.api.request<T>(path,body,token,method); }
    catch(error) {
      if (!token || !this.isUnauthorized(error)) throw error;
      if (!this.session?.refreshToken) { this.clear(); throw error; }
      // The server refused the token before doing any work, so the same request can be sent once more.
      if (this.session.accessToken === token && !await this.renew(token)) throw error;
      try { return await this.api.request<T>(path,body,this.session?.accessToken,method); }
      catch(retryError) { if (this.isUnauthorized(retryError)) this.logout(); throw retryError; }
    }
  }
  /** Swaps the refresh token for a new session. Resolves false when the customer has to sign in again. */
  private renew(stale: string): Promise<boolean> {
    // Each refresh token works once, so one request at a time across all tabs of this browser.
    const work = () => this.renewOnce(stale);
    return this.renewal ??= (navigator.locks ? navigator.locks.request(this.sessionKey, work) as Promise<boolean> : work())
      .finally(() => { this.renewal = undefined; });
  }
  private async renewOnce(stale: string): Promise<boolean> {
    const revision = this.revision, current = this.session, saved = this.read() ?? current;
    if (!current || !saved?.refreshToken) { this.clear(); return false; }
    if (saved.accessToken !== stale && saved.customerId === current.customerId && this.user() && !this.isDue(saved)) {
      this.session = saved; return true;
    }
    let next: CustomerSession;
    try { next = await this.api.request<CustomerSession>('customers/auth/refresh', { refreshToken: saved.refreshToken }); }
    catch (error) {
      if (!this.isUnauthorized(error)) throw error;
      if (revision === this.revision) this.clear();
      return false;
    }
    if (revision !== this.revision) { this.revoke(next.refreshToken); return false; }
    this.accept(next);
    return true;
  }
  sendOtp(email: string, name: string, password: string, phone=''): Promise<OtpChallenge> { return this.api.request('customers/auth/send-otp', { email: this.email(email), name: name.trim(), password,phone }); }
  async register(name: string, email: string, password: string, otp: string, phone=''): Promise<void> {
    if (!name.trim() || password.length < 8 || !/^\d{6}$/.test(otp)) throw new Error('Enter your name, a valid password and the six-digit verification code.');
    const session = await this.api.request<CustomerSession>('customers/auth/register', { name: name.trim(), email: this.email(email), password, otp,phone });
    this.accept(session);
  }
  async login(email: string, password: string): Promise<void> {
    if (!password) throw new Error('Enter your password.');
    const session = await this.api.request<CustomerSession>('customers/auth/login', { email: this.email(email), password });
    this.accept(session);
  }
  async update(details: Omit<AccountProfile, 'id'>): Promise<void> {
    if (!this.user() || !this.session) throw new Error('Please sign in to update your details.');
    this.user.set(await this.authenticatedRequest<AccountProfile>('customers/me', { ...details, name: details.name.trim(), email: this.email(details.email) }, 'PUT'));
  }
  sendPasswordOtp(): Promise<OtpChallenge> { return this.authenticatedRequest('customers/me/password/send-otp'); }
  /** The server ends every other session and returns a new one for this device. */
  async changePassword(newPassword: string, otp: string): Promise<void> {
    this.accept(await this.authenticatedRequest<CustomerSession>('customers/me/password', { newPassword, otp }, 'PUT'));
  }
  async sendEmailOtp(email: string, currentPassword: string): Promise<OtpChallenge> {
    return this.authenticatedRequest('customers/me/email/send-otp', { email: this.email(email), currentPassword });
  }
  async changeEmail(email: string, otp: string): Promise<void> {
    this.accept(await this.authenticatedRequest<CustomerSession>('customers/me/email', { email: this.email(email), otp }, 'PUT'));
  }
  logout(): void { this.revoke(this.session?.refreshToken); this.clear(); }
  /** Best effort: signing out on this device must work without a connection. */
  private revoke(refreshToken?: string | null): void {
    if (refreshToken) void this.api.request('customers/auth/logout', { refreshToken }).catch(() => {});
  }
  private clear(): void {
    this.revision++; this.session = null; clearTimeout(this.expiryTimer); this.user.set(null);
    try { sessionStorage.removeItem(this.sessionKey); localStorage.removeItem(this.sessionKey); } catch { /* Memory session still ends. */ }
  }
  private isUnauthorized(error: unknown): boolean { return error instanceof CustomerApiError && error.status === 401; }
  private isDue(session: SessionTokens, early = RENEW_BEFORE): boolean { return Date.parse(session.expires) - early <= Date.now(); }
  private read(): SavedSession | null {
    try {
      const saved = JSON.parse(localStorage.getItem(this.sessionKey) ?? sessionStorage.getItem(this.sessionKey) ?? 'null');
      return typeof saved?.accessToken === 'string' && Number.isFinite(Date.parse(saved.expires)) ? saved : null;
    } catch { return null; }
  }
  private accept(session: CustomerSession): void {
    const expires = Date.parse(session?.expires);
    if (!session?.accessToken || !session.user?.id || !session.user.email || !Number.isFinite(expires) || expires <= Date.now())
      throw new Error('The account server returned an invalid session. Please sign in again.');
    const { accessToken, refreshToken, refreshTokenExpires } = session;
    this.revision++; this.user.set(session.user); this.ready.set(true);
    this.session = { accessToken, expires: session.expires, ...(refreshToken ? { refreshToken, refreshTokenExpires, customerId: session.user.id } : {}) };
    try {
      // A renewable session outlives the tab; without a refresh token it still ends with the tab.
      const [store, other] = refreshToken ? [localStorage, sessionStorage] : [sessionStorage, localStorage];
      other.removeItem(this.sessionKey); store.setItem(this.sessionKey, JSON.stringify(this.session));
    } catch { /* Session remains valid in memory. */ }
    clearTimeout(this.expiryTimer);
    if (!refreshToken) this.expiryTimer = setTimeout(() => this.clear(), Math.min(expires - Date.now(), 2147483647));
  }
  private email(value: string): string {
    const email = value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
    return email;
  }
}
