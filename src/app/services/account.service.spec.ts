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
    saved = sessionStorage.getItem(key); sessionStorage.removeItem(key);
    api = jasmine.createSpyObj('CustomerApiService', ['request']);
    TestBed.configureTestingModule({ providers: [{ provide: CustomerApiService, useValue: api }] });
  });
  afterEach(() => { saved === null ? sessionStorage.removeItem(key) : sessionStorage.setItem(key, saved); });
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
});
