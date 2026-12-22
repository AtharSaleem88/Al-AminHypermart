import { TestBed } from '@angular/core/testing';
import { CustomerApiService } from './customer-api.service';
import { PasswordRecoveryService } from './password-recovery.service';

describe('Customer password recovery', () => {
  let api: jasmine.SpyObj<CustomerApiService>;
  let service: PasswordRecoveryService;
  beforeEach(() => {
    api = jasmine.createSpyObj('CustomerApiService', ['request']); api.request.and.resolveTo({ message: 'ok' });
    TestBed.configureTestingModule({ providers: [{ provide: CustomerApiService, useValue: api }] });
    service = TestBed.inject(PasswordRecoveryService);
  });
  it('requests a reset email through the customer API', async () => {
    await service.requestLink(' Shopper@example.test ');
    expect(api.request).toHaveBeenCalledWith('customers/auth/forgot-password', { email: 'shopper@example.test' });
  });
  it('passes the reset token exactly as decoded by the router', async () => {
    const token = 'abc+def/ghi==';
    await service.reset('shopper@example.test', token, 'Password-123!');
    expect(api.request).toHaveBeenCalledWith('customers/auth/reset-password', { email: 'shopper@example.test', token, newPassword: 'Password-123!' });
  });
  it('rejects invalid email, missing token and weak password without calling the API', async () => {
    await expectAsync(service.requestLink('invalid')).toBeRejected();
    await expectAsync(service.reset('shopper@example.test', '', 'Password-123!')).toBeRejected();
    await expectAsync(service.reset('shopper@example.test', 'token', 'short')).toBeRejected();
    expect(api.request).not.toHaveBeenCalled();
  });
});
