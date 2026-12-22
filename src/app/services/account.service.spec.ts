import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AccountService, AccountProfile } from './account.service';
import { CustomerApiError, CustomerApiService } from './customer-api.service';

@Component({ template: '' }) class SessionHost {}
describe('Customer API authentication', () => {
  const key = 'al_amin_customer_session_v2';
  const user: AccountProfile = { id: 'customer-1', name: 'Shopper', email: 'shopper@example.test', phone: '', address: '', city: '' };
  let saved: string | null;
  let api: jasmine.SpyObj<CustomerApiService>;
  const session = () => ({ user: { ...user }, accessToken: 'server-token', expires: new Date(Date.now() + 3600000).toISOString() });
  beforeEach(() => {
    saved = sessionStorage.getItem(key); sessionStorage.removeItem(key); localStorage.removeItem(key);
    api = jasmine.createSpyObj('CustomerApiService', ['request']);
    TestBed.configureTestingModule({ providers: [{ provide: CustomerApiService, useValue: api }] });
  });
  afterEach(() => { localStorage.removeItem(key); saved === null ? sessionStorage.removeItem(key) : sessionStorage.setItem(key, saved); });
  it('signs in through the server and stores only an expiring token', async () => {
    api.request.and.resolveTo(session());
    const account = TestBed.inject(AccountService);
    await account.login(' Shopper@example.test ', 'Password-123!');
    expect(api.request).toHaveBeenCalledWith('customers/auth/login', { email: user.email, password: 'Password-123!' });
    expect(account.user()).toEqual(user);
    const storage = sessionStorage.getItem(key)!;
    expect(storage).toContain('server-token'); expect(storage).not.toContain('Password-123!'); expect(storage).not.toContain(user.email);
    account.logout(); expect(account.user()).toBeNull(); expect(sessionStorage.getItem(key)).toBeNull();
  });
  it('does not create an account without a valid OTP and passes verified registration to the API', async () => {
    const account = TestBed.inject(AccountService);
    await expectAsync(account.register('Shopper', user.email, 'Password-123!', '')).toBeRejected();
    expect(api.request).not.toHaveBeenCalled();
    api.request.and.resolveTo(session());
    await account.register('Shopper', user.email, 'Password-123!', '123456');
    expect(api.request).toHaveBeenCalledWith('customers/auth/register', { name: 'Shopper', email: user.email, password: 'Password-123!', otp: '123456',phone:'' });
    expect(account.user()?.id).toBe(user.id);
  });
  it('never signs in when the API rejects the credentials', async () => {
    api.request.and.rejectWith(new CustomerApiError('Incorrect credentials', 401));
    const account = TestBed.inject(AccountService);
    await expectAsync(account.login(user.email, 'Wrong-password!')).toBeRejectedWithError('Incorrect credentials');
    expect(account.user()).toBeNull(); expect(sessionStorage.getItem(key)).toBeNull();
  });
  it('restores a saved token only after the server validates the current customer', async () => {
    sessionStorage.setItem(key, JSON.stringify({ accessToken: 'saved-token', expires: session().expires }));
    api.request.and.resolveTo(user);
    const account = TestBed.inject(AccountService);
    const fixture = TestBed.createComponent(SessionHost); fixture.detectChanges();
    await fixture.whenStable();
    expect(api.request).toHaveBeenCalledWith('customers/me', undefined, 'saved-token', 'GET');
    expect(account.user()).toEqual(user); expect(account.ready()).toBeTrue();
    fixture.destroy();
  });
  it('discards expired sessions without a server request', async () => {
    sessionStorage.setItem(key, JSON.stringify({ accessToken: 'expired', expires: '2000-01-01T00:00:00Z' }));
    const account = TestBed.inject(AccountService);
    const fixture = TestBed.createComponent(SessionHost); fixture.detectChanges(); await fixture.whenStable();
    expect(api.request).not.toHaveBeenCalled(); expect(account.user()).toBeNull(); expect(account.ready()).toBeTrue();
    fixture.destroy();
  });
  it('saves profile changes on the server and signs out after an unauthorized profile response', async () => {
    const account = TestBed.inject(AccountService); api.request.and.resolveTo(session());
    await account.login(user.email, 'Password-123!');
    const { id, ...details } = { ...user, address: 'Test address' };
    api.request.and.resolveTo({ id, ...details }); await account.update(details);
    expect(api.request).toHaveBeenCalledWith('customers/me', details, 'server-token', 'PUT');
    expect(account.user()?.address).toBe('Test address');
    api.request.and.rejectWith(new CustomerApiError('Expired', 401));
    await expectAsync(account.update(details)).toBeRejected(); expect(account.user()).toBeNull();
  });

  describe('with a refresh token', () => {
    const renewable = (n: number, minutes = 60) => ({ user: { ...user }, accessToken: 'access-' + n, expires: new Date(Date.now() + minutes * 60000).toISOString(),
      refreshToken: 'refresh-' + n, refreshTokenExpires: new Date(Date.now() + 30 * 86400000).toISOString() });
    const save = (n: number, minutes = 60) => { const { user: owner, ...tokens } = renewable(n, minutes); localStorage.setItem(key, JSON.stringify({ ...tokens, customerId: owner.id })); };
    const stored = () => JSON.parse(localStorage.getItem(key) ?? 'null');
    const calls = (path: string) => api.request.calls.allArgs().filter(args => args[0] === path);
    async function open() {
      const account = TestBed.inject(AccountService);
      const fixture = TestBed.createComponent(SessionHost); fixture.detectChanges();
      while (!account.ready()) await new Promise(done => setTimeout(done, 5));
      return account;
    }
    async function signedIn(minutes = 60) {
      const account = TestBed.inject(AccountService); api.request.and.resolveTo(renewable(1, minutes));
      await account.login(user.email, 'Password-123!'); api.request.calls.reset(); return account;
    }
    function answer(routes: Record<string, (body: any, token?: string) => unknown>) {
      api.request.and.callFake((async (path: string, body?: object, token?: string) => routes[path](body, token)) as any);
    }

    it('keeps the session after the browser closes and saves no personal details', async () => {
      await signedIn();
      expect(stored().refreshToken).toBe('refresh-1'); expect(sessionStorage.getItem(key)).toBeNull();
      expect(localStorage.getItem(key)).not.toContain(user.email);
    });
    it('renews an expired session when the customer returns', async () => {
      save(1, -600); answer({ 'customers/auth/refresh': () => renewable(2) });
      const account = await open();
      expect(calls('customers/auth/refresh')[0][1]).toEqual({ refreshToken: 'refresh-1' });
      expect(account.user()).toEqual(user); expect(stored().refreshToken).toBe('refresh-2');
    });
    it('renews once for simultaneous requests and sends them with the new token', async () => {
      const account = await signedIn(0.1); const used: unknown[] = [];
      answer({ 'customers/auth/refresh': () => renewable(2), 'customers/me/orders': (_, token) => { used.push(token); return []; } });
      await Promise.all([1, 2, 3].map(() => account.authenticatedRequest('customers/me/orders', undefined, 'GET')));
      expect(calls('customers/auth/refresh').length).toBe(1); expect(used).toEqual(['access-2', 'access-2', 'access-2']);
    });
    it('renews and repeats a request the server refused as unauthorized', async () => {
      const account = await signedIn();
      answer({ 'customers/auth/refresh': () => renewable(2),
        'customers/me/orders': (_, token) => { if (token === 'access-1') throw new CustomerApiError('Expired', 401); return ['order']; } });
      expect(await account.authenticatedRequest<string[]>('customers/me/orders', undefined, 'GET')).toEqual(['order']);
      expect(account.user()).toEqual(user);
    });
    it('uses the session another tab already renewed', async () => {
      const account = await signedIn(0.1); save(5);
      answer({ 'customers/me/orders': (_, token) => token });
      expect(await account.authenticatedRequest<string>('customers/me/orders', undefined, 'GET')).toBe('access-5');
      expect(calls('customers/auth/refresh').length).toBe(0);
    });
    it('signs out when the refresh token is refused, without sending the request as a guest', async () => {
      const account = await signedIn(0.1);
      answer({ 'customers/auth/refresh': () => { throw new CustomerApiError('Ended', 401); } });
      await expectAsync(account.authenticatedRequest('checkout/place', {})).toBeRejected();
      expect(calls('checkout/place').length).toBe(0); expect(account.user()).toBeNull(); expect(stored()).toBeNull();
    });
    it('stays signed in when the connection fails during a renewal', async () => {
      const account = await signedIn(0.1);
      answer({ 'customers/auth/refresh': () => { throw new CustomerApiError('Offline', 0); } });
      await expectAsync(account.authenticatedRequest('customers/me/orders', undefined, 'GET')).toBeRejected();
      expect(account.user()).toEqual(user); expect(stored().refreshToken).toBe('refresh-1');
    });
    it('keeps the saved session when the store cannot be reached at startup', async () => {
      save(1); answer({ 'customers/me': () => { throw new CustomerApiError('Offline', 0); } });
      const account = await open();
      expect(account.user()).toBeNull(); expect(stored().refreshToken).toBe('refresh-1');
    });
    it('ends the session on the server at sign-out, even during a renewal', async () => {
      const account = await signedIn(0.1); let finish!: (value: unknown) => void;
      answer({ 'customers/auth/refresh': () => new Promise(done => finish = done), 'customers/auth/logout': () => ({}) });
      const pending = account.authenticatedRequest('customers/me/orders', undefined, 'GET');
      while (!finish) await new Promise(done => setTimeout(done, 5));
      account.logout(); finish(renewable(2));
      await expectAsync(pending).toBeRejected();
      expect(calls('customers/auth/logout').map(args => args[1])).toEqual([{ refreshToken: 'refresh-1' }, { refreshToken: 'refresh-2' }]);
      expect(account.user()).toBeNull(); expect(stored()).toBeNull();
    });
    it('replaces the session after a password or email change', async () => {
      const account = await signedIn();
      answer({ 'customers/me/password': () => renewable(2), 'customers/me/email': () => ({ ...renewable(3), user: { ...user, email: 'new@example.test' } }) });
      await account.changePassword('Password-456!', '123456');
      expect(api.request).toHaveBeenCalledWith('customers/me/password', { newPassword: 'Password-456!', otp: '123456' }, 'access-1', 'PUT');
      expect(stored().refreshToken).toBe('refresh-2');
      await account.changeEmail(' New@example.test ', '654321');
      expect(api.request).toHaveBeenCalledWith('customers/me/email', { email: 'new@example.test', otp: '654321' }, 'access-2', 'PUT');
      expect(stored().refreshToken).toBe('refresh-3'); expect(account.user()?.email).toBe('new@example.test');
    });
    it('shows the new email after another tab changed it', async () => {
      const account = await signedIn(); save(2);
      answer({ 'customers/me': () => ({ ...user, email: 'new@example.test' }) });
      window.dispatchEvent(new StorageEvent('storage', { key })); await new Promise(done => setTimeout(done, 10));
      expect(account.user()?.email).toBe('new@example.test'); expect(calls('customers/auth/refresh').length).toBe(0);
    });
    it('signs out when another tab signs out', async () => {
      save(1); answer({ 'customers/me': () => user }); const account = await open(); expect(account.user()).toEqual(user);
      localStorage.removeItem(key); window.dispatchEvent(new StorageEvent('storage', { key }));
      expect(account.user()).toBeNull();
    });
  });
});
