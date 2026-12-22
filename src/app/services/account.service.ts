import { Injectable, afterNextRender, inject, signal, DestroyRef } from '@angular/core';
import { CustomerApiError, CustomerApiService } from './customer-api.service';

export interface AccountProfile { id: string; name: string; email: string; phone: string; address: string; city: string; }
export interface OtpChallenge { expiresAt: string; serverTime: string; expiresInSeconds: number; }
interface CustomerSession { user: AccountProfile; accessToken: string; expires: string; }
@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly api = inject(CustomerApiService);
  private readonly sessionKey = 'al_amin_customer_session_v2';
  private token = '';
  private expiryTimer?: ReturnType<typeof setTimeout>;
  private revision = 0;
  readonly user = signal<AccountProfile | null>(null);
  readonly ready = signal(false);
  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.expiryTimer));
    afterNextRender(() => { void this.restore(); });
  }
  private async restore(): Promise<void> {
    const revision = this.revision;
    try {
      // Remove the old browser-only credential database; it is never used for real authentication.
      localStorage.removeItem('al_amin_accounts_preview_v1');
      localStorage.removeItem('al_amin_order_history_preview_v1');
      sessionStorage.removeItem('al_amin_demo_order_v1');
      sessionStorage.removeItem('al_amin_account_session_v1');
      const saved = JSON.parse(sessionStorage.getItem(this.sessionKey) ?? 'null');
      if (!saved) return;
      if (typeof saved.accessToken !== 'string' || !Number.isFinite(Date.parse(saved.expires)) || Date.parse(saved.expires) <= Date.now()) {
        this.logout(); return;
      }
      const profile = await this.api.request<AccountProfile>('customers/me', undefined, saved.accessToken, 'GET');
      if (revision === this.revision) this.accept({ ...saved, user: profile });
    } catch { if (revision === this.revision) this.logout(); }
    finally { this.ready.set(true); }
  }
  async authenticatedRequest<T>(path:string, body?:object, method='POST'): Promise<T> {
    try { return await this.api.request<T>(path,body,this.token || undefined,method); }
    catch(error) { if(this.token && error instanceof CustomerApiError && error.status===401)this.logout();throw error; }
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
    if (!this.user() || !this.token) throw new Error('Please sign in to update your details.');
    try {
      const user = await this.api.request<AccountProfile>('customers/me', { ...details, name: details.name.trim(), email: this.email(details.email) }, this.token, 'PUT');
      this.user.set(user);
    } catch (error) {
      if (error instanceof CustomerApiError && error.status === 401) this.logout();
      throw error;
    }
  }
  logout(): void {
    this.revision++; this.token = ''; clearTimeout(this.expiryTimer); this.user.set(null);
    try { sessionStorage.removeItem(this.sessionKey); } catch { /* Memory session still ends. */ }
  }
  private accept(session: CustomerSession): void {
    const expires = Date.parse(session?.expires);
    if (!session?.accessToken || !session.user?.id || !session.user.email || !Number.isFinite(expires) || expires <= Date.now())
      throw new Error('The account server returned an invalid session. Please sign in again.');
    this.revision++; this.token = session.accessToken; this.user.set(session.user); this.ready.set(true);
    try { sessionStorage.setItem(this.sessionKey, JSON.stringify({ accessToken: this.token, expires: session.expires })); } catch { /* Session remains valid in memory. */ }
    clearTimeout(this.expiryTimer);
    this.expiryTimer = setTimeout(() => this.logout(), Math.min(expires - Date.now(), 2147483647));
  }
  private email(value: string): string {
    const email = value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
    return email;
  }
}
