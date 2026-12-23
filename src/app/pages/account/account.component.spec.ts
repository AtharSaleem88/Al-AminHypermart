import { StorefrontService } from '../../services/storefront.service';
import { Router } from '@angular/router';
import { OrderService } from '../../services/order.service';
import { CartService } from '../../services/cart.service';
import { CATALOG } from '../../data/catalog.test-fixtures';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AccountComponent } from './account.component';
import { AccountService } from '../../services/account.service';

describe('Branded account area', () => {
  beforeEach(() => {TestBed.configureTestingModule({ imports: [AccountComponent], providers: [provideRouter([])] });spyOn(TestBed.inject(OrderService),'loadHistory').and.resolveTo();});
  it('shows sign in instead of private account content to a signed-out visitor', () => {
    const fixture = TestBed.createComponent(AccountComponent);
    fixture.detectChanges(); const service = TestBed.inject(AccountService); service.ready.set(true); service.user.set(null); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#account-email')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.account-nav')).toBeNull();
    fixture.destroy();
  });
  it('displays account navigation and the signed-in user name', () => {
    spyOn(window,'matchMedia').and.returnValue({matches:false} as MediaQueryList);
    const fixture = TestBed.createComponent(AccountComponent); fixture.detectChanges();
    const service = TestBed.inject(AccountService); service.ready.set(true); service.user.set({ id: 'test', name: 'Test Shopper', email: 'test@example.test', phone: '', address: '', city: '' }); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Account settings');
    expect(fixture.nativeElement.querySelector('a[href="/account/orders"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('a[href="/account/details"]')).toBeTruthy();
    (window.matchMedia as jasmine.Spy).and.returnValue({matches:true} as MediaQueryList); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[href="/account/orders#account-content"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('a[href="/account/details#account-content"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.account-nav a[href="/account"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.profile-form')).toBeTruthy();
    fixture.destroy();
  });
  it('rejects invalid credentials before calling the account service', async () => {
    const fixture = TestBed.createComponent(AccountComponent); fixture.detectChanges();
    const login = spyOn(TestBed.inject(AccountService), 'login');
    fixture.componentInstance.authForm.patchValue({ email: 'invalid', password: 'short' });
    await fixture.componentInstance.authenticate();
    expect(login).not.toHaveBeenCalled();
    expect(fixture.componentInstance.error()).toContain('valid email');
    fixture.destroy();
  });
  it('fills in the email typed at checkout', () => {
    TestBed.inject(OrderService).checkoutDraft.set({ name: '', email: 'shopper@example.test', phone: '', address: '', apartment: '', notes: '', payment: 'cod' });
    const fixture = TestBed.createComponent(AccountComponent); fixture.detectChanges();
    expect(fixture.componentInstance.authForm.controls.email.value).toBe('shopper@example.test');
    expect(TestBed.inject(OrderService).checkoutDraft()).not.toBeNull();
  });
  it('returns to the landing page after a successful sign in', async () => {
    const fixture = TestBed.createComponent(AccountComponent); fixture.detectChanges();
    spyOn(TestBed.inject(AccountService), 'login').and.resolveTo();
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    fixture.componentInstance.authForm.patchValue({ email: 'test@example.test', password: 'Preview-only-123' });
    await fixture.componentInstance.authenticate();
    expect(navigate).toHaveBeenCalledWith('/');
    fixture.destroy();
  });
  it('reorders current catalogue products at current prices without replacing the basket or duplicating a click', async () => {
    const cart = TestBed.inject(CartService); cart.clearCart();
    const available = CATALOG.filter(product => product.inStock !== false); const first = available[0], second = available[1];
    cart.addItem({ id: second.id, name: second.title, price: second.price, image: second.image });
    cart.addItem({ id: first.id, name: first.title, price: 1, image: first.image });
    const order = { id: 'TEST-REORDER', createdAt: new Date().toISOString(), total: 100, demo: true as const, accountId: 'test', items: [{ id: first.id, name: first.title, unitPrice: 50, quantity: 2, category: 'Test', image: first.image }, { id: 'removed', name: 'Unavailable item', unitPrice: 10, quantity: 1, category: 'Test', image: '' }] };
    spyOn(TestBed.inject(OrderService), 'accountHistory').and.returnValue([order]);
    spyOn(TestBed.inject(StorefrontService), 'product').and.callFake(async id => { const product=CATALOG.find(p=>p.id===id); if(!product)throw new Error('Not available');return product; });
    const fixture = TestBed.createComponent(AccountComponent); fixture.detectChanges();
    await fixture.componentInstance.reorder(order);
    expect(cart.items().find(item => item.id === first.id)?.quantity).toBe(3);
    expect(cart.items().find(item => item.id === first.id)?.unitPrice).toBe(first.price);
    expect(cart.items().find(item => item.id === second.id)?.quantity).toBe(1);
    expect(fixture.componentInstance.message()).toContain('Unavailable item');
    await fixture.componentInstance.reorder(order);
    expect(cart.items().find(item => item.id === first.id)?.quantity).toBe(3);
    cart.dismissToast(); cart.clearCart(); fixture.destroy();
  });});

import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';

describe('Email verification popup', () => {
  const challenge = () => ({ expiresAt: new Date(Date.now() + 60000).toISOString(), serverTime: new Date().toISOString(), expiresInSeconds: 60 });
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AccountComponent], providers: [provideRouter([]), {
      provide: ActivatedRoute, useValue: { snapshot: { data: { mode: 'register' }, queryParamMap: convertToParamMap({}) }, data: of({ mode: 'register' }), queryParamMap: of(convertToParamMap({})) },
    }] });
  });
  it('requires email verification before account creation and expires after one minute', fakeAsync(() => {
    const fixture = TestBed.createComponent(AccountComponent); fixture.detectChanges();
    const account = TestBed.inject(AccountService); account.ready.set(true); fixture.detectChanges();
    const send = spyOn(account, 'sendOtp').and.callFake(async () => challenge());
    const register = spyOn(account, 'register').and.resolveTo();
    const component = fixture.componentInstance;
    component.authForm.setValue({ name: 'Shopper', phone:'03001234567', email: 'shopper@example.test', password: 'Password-123!', confirm: 'Password-123!' });
    component.authenticate(); flushMicrotasks(); fixture.detectChanges();
    expect(send).toHaveBeenCalled(); expect(register).not.toHaveBeenCalled();
    expect((fixture.nativeElement.querySelector('.email-otp-dialog') as HTMLDialogElement).open).toBeTrue();
    expect(component.otpSeconds()).toBe(60);
    component.otpForm.setValue({ code: '123456' });
    tick(60000); component.verifyOtp(); flushMicrotasks();
    expect(component.otpSeconds()).toBe(0); expect(register).not.toHaveBeenCalled();
    expect(component.otpError()).toContain('expired');
    component.resendOtp(); flushMicrotasks(); expect(send).toHaveBeenCalledTimes(2); expect(component.otpSeconds()).toBe(60);
    component.closeOtp(); fixture.destroy();
  }));
  describe('from account settings', () => {
    const user = { id: 'customer', name: 'Shopper', email: 'shopper@example.test', phone: '03001234567', address: 'Garden Road', city: 'Gujranwala' };
    function settings() {
      TestBed.overrideProvider(ActivatedRoute, { useValue: { snapshot: { data: { view: 'details' }, queryParamMap: convertToParamMap({}) }, data: of({ view: 'details' }), queryParamMap: of(convertToParamMap({})) } });
      const fixture = TestBed.createComponent(AccountComponent); fixture.detectChanges();
      const account = TestBed.inject(AccountService); account.ready.set(true); account.user.set(user); fixture.detectChanges();
      return { fixture, account, component: fixture.componentInstance, page: fixture.nativeElement as HTMLElement };
    }
    it('has no city field and keeps a saved city as part of the address', async () => {
      const { fixture, account, component, page } = settings();
      const update = spyOn(account, 'update').and.resolveTo();
      expect(page.querySelector('#profile-city')).toBeNull(); expect(page.querySelector('#profile-email')).toBeNull();
      expect(component.profileForm.controls.address.value).toBe('Garden Road, Gujranwala');
      await component.saveDetails();
      expect(update).toHaveBeenCalledOnceWith({ name: 'Shopper', email: user.email, phone: user.phone, address: 'Garden Road, Gujranwala', city: '' });
      fixture.destroy();
    });
    it('changes the password only after the emailed code', fakeAsync(() => {
      const { fixture, account, component, page } = settings();
      const send = spyOn(account, 'sendPasswordOtp').and.callFake(async () => challenge());
      const change = spyOn(account, 'changePassword').and.resolveTo();
      component.startChange('password'); fixture.detectChanges();
      component.passwordForm.setValue({ password: 'Password-456!', confirm: 'Different-456!' }); component.changePassword(); flushMicrotasks();
      expect(component.securityError()).toContain('do not match'); expect(send).not.toHaveBeenCalled();
      component.passwordForm.setValue({ password: 'Password-456!', confirm: 'Password-456!' }); component.changePassword(); flushMicrotasks(); fixture.detectChanges();
      expect(send).toHaveBeenCalledTimes(1); expect(change).not.toHaveBeenCalled(); expect(component.otpEmail()).toBe(user.email);
      expect(page.querySelector('.email-otp-dialog .primary-button')!.textContent).toContain('change password');
      component.otpForm.setValue({ code: '123456' }); component.verifyOtp(); flushMicrotasks(); fixture.detectChanges();
      expect(change).toHaveBeenCalledOnceWith('Password-456!', '123456');
      expect(component.otpOpen()).toBeFalse(); expect(component.changing()).toBeNull(); expect(page.querySelector('.account-security')!.textContent).toContain('password has been changed');
      fixture.destroy();
    }));
    it('sends the email change code to the new address and keeps the old email until it is confirmed', fakeAsync(() => {
      const { fixture, account, component } = settings();
      const send = spyOn(account, 'sendEmailOtp').and.callFake(async () => challenge());
      const change = spyOn(account, 'changeEmail').and.rejectWith(new Error('The code is incorrect or expired.'));
      component.startChange('email');
      component.emailForm.setValue({ email: user.email, password: 'Password-123!' }); component.changeEmail(); flushMicrotasks();
      expect(component.securityError()).toContain('already'); expect(send).not.toHaveBeenCalled();
      component.emailForm.setValue({ email: 'New@example.test', password: 'Password-123!' }); component.changeEmail(); flushMicrotasks();
      expect(send).toHaveBeenCalledOnceWith('new@example.test', 'Password-123!'); expect(component.otpEmail()).toBe('new@example.test');
      component.otpForm.setValue({ code: '123456' }); component.verifyOtp(); flushMicrotasks();
      expect(change).toHaveBeenCalledOnceWith('new@example.test', '123456');
      expect(component.otpError()).toContain('incorrect'); expect(component.otpOpen()).toBeTrue(); expect(account.user()?.email).toBe(user.email);
      fixture.destroy();
    }));
    it('keeps unsaved details when the session changes', () => {
      const { fixture, account, component } = settings();
      component.profileForm.controls.address.setValue('New Road'); component.profileForm.markAsDirty();
      account.user.set({ ...user, email: 'new@example.test' }); fixture.detectChanges();
      expect(component.profileForm.controls.address.value).toBe('New Road');
      fixture.destroy();
    });
  });
  it('submits the verified code once and clears the pending registration after success', fakeAsync(() => {
    const fixture = TestBed.createComponent(AccountComponent); fixture.detectChanges();
    const account = TestBed.inject(AccountService); account.ready.set(true); fixture.detectChanges();
    spyOn(account, 'sendOtp').and.callFake(async () => challenge());
    const register = spyOn(account, 'register').and.resolveTo();
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const component = fixture.componentInstance;
    component.authForm.setValue({ name: 'Shopper', phone:'03001234567', email: 'shopper@example.test', password: 'Password-123!', confirm: 'Password-123!' });
    component.authenticate(); flushMicrotasks(); fixture.detectChanges();
    component.otpForm.setValue({ code: '123456' }); component.verifyOtp(); component.verifyOtp(); flushMicrotasks();
    expect(register).toHaveBeenCalledOnceWith('Shopper', 'shopper@example.test', 'Password-123!', '123456','03001234567');
    expect(navigate).toHaveBeenCalledWith('/'); expect(component.otpOpen()).toBeFalse();
    component.verifyOtp(); flushMicrotasks(); expect(register).toHaveBeenCalledTimes(1);
    fixture.destroy();
  }));
});
