import { NavigationContextService } from '../../services/navigation-context.service';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { CheckoutComponent } from './checkout.component';
import { AccountService } from '../../services/account.service';
import { CartService } from '../../services/cart.service';
import { OrderService } from '../../services/order.service';
import { AlertService } from '../../services/alert.service';
describe('Live customer checkout',()=>{
 let account:any;let orders:any;let cart:CartService;
 const alerts={show:jasmine.createSpy('show'),confirmTotal:jasmine.createSpy('confirmTotal')};
 const user={id:'customer',name:'Shopper',email:'shopper@example.test',phone:'03001234567',address:'Garden Road',city:'Gujranwala'};
 const details={email:user.email,phone:user.phone,address:'Garden Road',apartment:'',notes:'',payment:'cod'};
 beforeEach(async()=>{
  account={user:signal<any>(null),ready:signal(true)};
  alerts.show.calls.reset();alerts.confirmTotal.calls.reset();alerts.confirmTotal.and.resolveTo(false);
  orders=jasmine.createSpyObj('orders',['isGuestVerified','sendGuestOtp','verifyGuest','review','place']);orders.isGuestVerified.and.returnValue(false);orders.guestCheckoutChosen=signal(false);
  await TestBed.configureTestingModule({imports:[CheckoutComponent],providers:[provideRouter([]),{provide:AlertService,useValue:alerts},{provide:AccountService,useValue:account},{provide:OrderService,useValue:orders}]}).compileComponents();
  cart=TestBed.inject(CartService);cart.clearCart();cart.addItem({id:'11111111-1111-1111-1111-111111111111',name:'Live item',price:3700});
 });
 afterEach(()=>{cart.clearCart();});
 it('offers sign in or guest checkout without asking guests to register',()=>{const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();expect(f.nativeElement.textContent).toContain('Continue as guest');expect(f.nativeElement.querySelector('#checkout-form')).toBeNull();f.destroy();});
 it('prefills saved customer details and skips guest verification',async()=>{account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();expect(f.componentInstance.details.email).toBe(user.email);expect(f.componentInstance.details.phone).toBe(user.phone);expect(f.componentInstance.details.address).toContain(user.city);orders.review.and.resolveTo({items:cart.items(),total:3700,subtotal:3700,deliveryFee:0,bagFee:0});await f.componentInstance.reviewOrder();expect(orders.sendGuestOtp).not.toHaveBeenCalled();expect(f.componentInstance.reviewReady).toBeTrue();f.destroy();});
 it('requires guest OTP before requesting an order review',async()=>{const f=TestBed.createComponent(CheckoutComponent);const c=f.componentInstance;c.guestMode=true;c.form.setValue(details);f.detectChanges();orders.sendGuestOtp.and.resolveTo({expiresAt:new Date(Date.now()+60000).toISOString(),serverTime:new Date().toISOString()});await c.reviewOrder();expect(orders.review).not.toHaveBeenCalled();expect(c.otpSeconds()).toBeGreaterThan(0);expect(c.guestOtpDialog.nativeElement.open).toBeTrue();c.guestOtpDialog.nativeElement.close();f.destroy();});
 it('keeps the basket on placement failure and only clears it after server confirmation',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.review.and.resolveTo({items:cart.items(),total:3750,subtotal:3700,deliveryFee:50,bagFee:0});await c.reviewOrder();
  orders.place.and.rejectWith(new Error('Offline'));await c.placeOrder();expect(cart.itemCount()).toBe(1);expect(c.placedOrder).toBeNull();
  orders.place.and.resolveTo({id:'real-order',items:c.reviewItems,total:3750,createdAt:new Date().toISOString()});await c.placeOrder();expect(cart.itemCount()).toBe(0);expect(c.placedOrder?.id).toBe('real-order');
  expect(orders.place.calls.first().args[2]).toBe(orders.place.calls.mostRecent().args[2]);await c.placeOrder();expect(orders.place).toHaveBeenCalledTimes(2);f.destroy();
 });
 it('rejects a changed basket before placing the order',async()=>{account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;orders.review.and.resolveTo({items:cart.items().map(i=>({...i})),total:3700});await c.reviewOrder();cart.increaseQuantity(cart.items()[0].id);await c.placeOrder();expect(orders.place).not.toHaveBeenCalled();expect(c.orderError).toContain('basket changed');f.destroy();});
 it('places from the delivery form without rendering a separate review screen',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.review.and.resolveTo({items:cart.items(),total:3700,subtotal:3700,deliveryFee:0,bagFee:0});orders.place.and.resolveTo({id:'order',items:cart.items(),total:3700,createdAt:new Date().toISOString()});
  await c.submitOrder();f.detectChanges();expect(orders.place).toHaveBeenCalledTimes(1);expect(f.nativeElement.querySelector('.checkout-review')).toBeNull();expect(f.nativeElement.querySelector('.order-confirmation')).not.toBeNull();f.destroy();
 });
 it('shows changed fees inline and asks for confirmation before placing',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.review.and.resolveTo({items:cart.items(),total:3750,subtotal:3700,deliveryFee:50,bagFee:0});await c.submitOrder();f.detectChanges();expect(orders.place).not.toHaveBeenCalled();expect(f.nativeElement.querySelector('#checkout-form')).not.toBeNull();expect(f.nativeElement.querySelector('.checkout-review')).toBeNull();expect(alerts.confirmTotal).toHaveBeenCalledWith('Rs. 3,750');f.destroy();
 }); it('remembers the guest choice and resumes the previous-page basket without repeating the choice',async()=>{
  const navigation=TestBed.inject(NavigationContextService);navigation.shoppingPage.set('/shop?brand=Brand');const resume=spyOn(navigation,'returnAfterLogin').and.resolveTo(true);
  const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();await f.componentInstance.continueAsGuest();expect(orders.guestCheckoutChosen()).toBeTrue();expect(resume).toHaveBeenCalledWith('/checkout');expect(cart.isDrawerOpen()).toBeFalse();f.destroy();
  const next=TestBed.createComponent(CheckoutComponent);next.detectChanges();expect(next.nativeElement.querySelector('#checkout-form')).not.toBeNull();expect(next.nativeElement.querySelector('.checkout-entry')).toBeNull();next.destroy();
 }); it('confirms updated fees in the dialog and places immediately after confirmation',async()=>{
  account.user.set(user);alerts.confirmTotal.and.resolveTo(true);
  const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.review.and.resolveTo({items:cart.items(),total:3750,subtotal:3700,deliveryFee:50,bagFee:0});
  orders.place.and.resolveTo({id:'fee-order',items:cart.items(),total:3750,createdAt:new Date().toISOString()});
  await c.submitOrder();f.detectChanges();
  expect(orders.place).toHaveBeenCalledTimes(1);expect(c.placedOrder?.id).toBe('fee-order');
  expect(f.nativeElement.querySelector('.order-confirmation')).not.toBeNull();f.destroy();
 });
 it('retries uncertain placement with the same key without reviewing already depleted stock',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.review.and.resolveTo({items:cart.items(),total:3700,subtotal:3700,deliveryFee:0,bagFee:0});
  orders.place.and.rejectWith(new Error('Connection timed out'));
  await c.submitOrder();expect(alerts.show).toHaveBeenCalledWith('Connection timed out','error');
  orders.place.and.resolveTo({id:'saved-order',items:cart.items(),total:3700,createdAt:new Date().toISOString()});
  await c.submitOrder();expect(orders.review).toHaveBeenCalledTimes(1);
  expect(orders.place.calls.first().args[2]).toBe(orders.place.calls.mostRecent().args[2]);
  expect(c.placedOrder?.id).toBe('saved-order');f.destroy();
 });
 it('shows stock rejection as a branded alert and keeps the basket',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();
  orders.review.and.rejectWith(new Error('Milk: you requested 5, but only 2 are currently available.'));
  await f.componentInstance.submitOrder();
  expect(alerts.show).toHaveBeenCalledWith(jasmine.stringMatching('only 2'),'error');
  expect(orders.place).not.toHaveBeenCalled();expect(cart.itemCount()).toBe(1);f.destroy();
 }); it('renders the confirmation after the asynchronous response without another click',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.autoDetectChanges();await f.whenStable();
  orders.review.and.resolveTo({items:cart.items(),total:3700,subtotal:3700,deliveryFee:0,bagFee:0});
  orders.place.and.resolveTo({id:'immediate-receipt',orderNo:'AL-261218-0001',items:cart.items(),total:3700,createdAt:new Date().toISOString()});
  await f.componentInstance.submitOrder();await f.whenStable();
  expect(f.nativeElement.querySelector('.order-confirmation')).not.toBeNull();
  expect(f.nativeElement.textContent).toContain('AL-261218-0001');expect(f.nativeElement.textContent).not.toContain('immediate-receipt');f.destroy();
 });});
