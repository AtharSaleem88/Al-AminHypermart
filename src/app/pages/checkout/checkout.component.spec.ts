import { NavigationContextService } from '../../services/navigation-context.service';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { CheckoutComponent } from './checkout.component';
import { AccountService } from '../../services/account.service';
import { CartService } from '../../services/cart.service';
import { OrderService } from '../../services/order.service';
import { AlertService } from '../../services/alert.service';
import { CustomerApiError } from '../../services/customer-api.service';
describe('Live customer checkout',()=>{
 let account:any;let orders:any;let cart:CartService;
 const alerts={show:jasmine.createSpy('show'),confirmTotal:jasmine.createSpy('confirmTotal')};
 const user={id:'customer',name:'Shopper',email:'shopper@example.test',phone:'03001234567',address:'Garden Road',city:'Gujranwala'};
 const details={name:user.name,email:user.email,phone:user.phone,address:'Garden Road',apartment:'',notes:'',payment:'cod'};
 beforeEach(async()=>{
  account={user:signal<any>(null),ready:signal(true)};
  alerts.show.calls.reset();alerts.confirmTotal.calls.reset();alerts.confirmTotal.and.resolveTo(false);
  orders=jasmine.createSpyObj('orders',['isGuestVerified','sendGuestOtp','verifyGuest','review','place','validateCoupon']);orders.isGuestVerified.and.returnValue(false);orders.guestCheckoutChosen=signal(false);orders.checkoutDraft=signal(null);
  await TestBed.configureTestingModule({imports:[CheckoutComponent],providers:[provideRouter([]),{provide:AlertService,useValue:alerts},{provide:AccountService,useValue:account},{provide:OrderService,useValue:orders}]}).compileComponents();
  cart=TestBed.inject(CartService);cart.clearCart();cart.addItem({id:'11111111-1111-1111-1111-111111111111',name:'Live item',price:3700});
 });
 afterEach(()=>{cart.clearCart();});
 it('requires the complete delivery form before sending guest verification',async()=>{
  const f=TestBed.createComponent(CheckoutComponent);const c=f.componentInstance;c.guestMode=true;c.form.patchValue({email:user.email,phone:user.phone});f.detectChanges();
  await c.sendGuestOtp();expect(orders.sendGuestOtp).not.toHaveBeenCalled();expect(c.form.controls.address.touched).toBeTrue();expect(c.orderError).toContain('delivery');f.destroy();
 });
 describe('guest email verification',()=>{
  const start=async()=>{
   const f=TestBed.createComponent(CheckoutComponent);const c=f.componentInstance;c.guestMode=true;c.form.setValue(details);f.detectChanges();
   orders.sendGuestOtp.and.resolveTo({expiresAt:new Date(Date.now()+60000).toISOString(),serverTime:new Date().toISOString()});
   orders.verifyGuest.and.callFake(async()=>{orders.isGuestVerified.and.returnValue(true);});
   orders.place.and.callFake(async(_contact:any,items:any,_key:string,total:number)=>({id:'guest-order',items,total,createdAt:new Date().toISOString()}));
   return {f,c};
  };
  const quote=(total:number,more={})=>orders.review.and.resolveTo({items:cart.items(),total,subtotal:3700,deliveryFee:0,bagFee:55,...more});
  it('places the order once as soon as the code is correct',async()=>{
   const {f,c}=await start();quote(3755);
   expect(f.nativeElement.querySelector('button[form="checkout-form"]').textContent).toContain('Verify email & place order');
   await c.submitOrder();expect(c.guestOtpDialog.nativeElement.open).toBeTrue();expect(orders.place).not.toHaveBeenCalled();
   c.otpCode.setValue('123456');const verify=spyOn(c,'verifyGuest').and.callThrough();
   const submit=new Event('submit',{bubbles:true,cancelable:true});c.guestOtpDialog.nativeElement.querySelector('form')!.dispatchEvent(submit);
   expect(submit.defaultPrevented).toBeTrue();expect(verify).toHaveBeenCalledTimes(1);
   await verify.calls.mostRecent().returnValue;f.detectChanges();
   expect(orders.place).toHaveBeenCalledTimes(1);expect(orders.place.calls.mostRecent().args[0].name).toBe(details.name);expect(orders.place.calls.mostRecent().args[3]).toBe(3755);
   expect(alerts.confirmTotal).not.toHaveBeenCalled();expect(c.guestOtpDialog.nativeElement.open).toBeFalse();expect(f.nativeElement.querySelector('.order-confirmation')).not.toBeNull();f.destroy();
  });
  it('applies a valid promo saving without a second confirmation',async()=>{
   const {f,c}=await start();c.promoCode.setValue('SAVE10');await c.applyPromo();quote(3385,{discountAmount:370});
   await c.submitOrder();c.otpCode.setValue('123456');await c.verifyGuest();
   expect(alerts.confirmTotal).not.toHaveBeenCalled();expect(orders.place.calls.mostRecent().args[0].couponCode).toBe('SAVE10');expect(orders.place.calls.mostRecent().args[3]).toBe(3385);f.destroy();
  });
  it('does not place the order when the promo code is rejected, then allows it at the full total',async()=>{
   const {f,c}=await start();c.promoCode.setValue('NOPE');await c.applyPromo();
   orders.review.and.rejectWith(new CustomerApiError('Invalid or inactive promo code.',400,'coupon_invalid'));
   await c.submitOrder();c.otpCode.setValue('123456');await c.verifyGuest();f.detectChanges();
   expect(orders.place).not.toHaveBeenCalled();expect(c.details).toEqual(details);expect(cart.itemCount()).toBe(1);expect(f.nativeElement.querySelector('.promo-code__status').textContent).toContain('Invalid or inactive');
   expect(f.nativeElement.querySelector('button[form="checkout-form"]').textContent).toContain('Place order · Rs. 3,755');
   quote(3755);await c.submitOrder();expect(orders.place).toHaveBeenCalledTimes(1);f.destroy();
  });
  it('asks before placing at a higher total and stops if it is declined',async()=>{
   const {f,c}=await start();quote(3855);await c.submitOrder();c.otpCode.setValue('123456');await c.verifyGuest();
   expect(alerts.confirmTotal).toHaveBeenCalledWith('Rs. 3,855');expect(orders.place).not.toHaveBeenCalled();expect(cart.itemCount()).toBe(1);f.destroy();
  });
  it('does not place the order if the dialog was closed while the code was being checked',async()=>{
   const {f,c}=await start();quote(3755);await c.submitOrder();c.otpCode.setValue('123456');
   const verifying=c.verifyGuest();c.guestOtpDialog.nativeElement.close();await verifying;
   expect(orders.place).not.toHaveBeenCalled();expect(c.guestVerified).toBeTrue();expect(c.reviewReady).toBeTrue();f.destroy();
  });
 });
 it('prompts registered guests to sign in and keeps their form and basket intact',async()=>{
  const f=TestBed.createComponent(CheckoutComponent);const c=f.componentInstance;c.guestMode=true;c.form.setValue(details);f.detectChanges();
  const message='This email is already registered. Please sign in to continue.';const popup=spyOn(c.guestOtpDialog.nativeElement,'showModal');
  orders.sendGuestOtp.and.rejectWith(new CustomerApiError(message,409,'signin_required'));
  await c.submitOrder();f.detectChanges();
  expect(popup).not.toHaveBeenCalled();expect(alerts.show).not.toHaveBeenCalled();expect(c.signInRequired()).toBeTrue();
  expect(f.nativeElement.textContent.split(message).length).toBe(2);expect(f.nativeElement.querySelector('.checkout-error')).toBeNull();
  expect(f.nativeElement.querySelector('.sign-in-required a').getAttribute('href')).toContain('/login?returnTo=');
  expect(f.nativeElement.querySelector('button[form="checkout-form"]')).toBeNull();expect(f.nativeElement.querySelector('#email').getAttribute('aria-invalid')).toBe('true');
  expect(c.details).toEqual(details);expect(cart.itemCount()).toBe(1);expect(orders.place).not.toHaveBeenCalled();
  c.rememberGuestDetails();expect(orders.checkoutDraft()).toEqual(details);
  c.form.controls.email.setValue('another@example.test');f.detectChanges();expect(c.signInRequired()).toBeFalse();
  expect(f.nativeElement.querySelector('.sign-in-required')).toBeNull();expect(f.nativeElement.querySelector('button[form="checkout-form"]')).not.toBeNull();f.destroy();
  account.user.set({...user,phone:'03007654321'});const resumed=TestBed.createComponent(CheckoutComponent);resumed.detectChanges();
  expect(resumed.componentInstance.details.address).toBe(details.address);expect(resumed.componentInstance.details.phone).toBe('03007654321');expect(orders.checkoutDraft()).toBeNull();resumed.destroy();
 });
 it('asks a guest who registered during checkout to sign in, without placing the order',async()=>{
  const refused=new CustomerApiError('Please sign in.',409,'signin_required');
  for(const call of ['review','place']){
   orders.isGuestVerified.and.returnValue(true);orders[call].and.rejectWith(refused);
   if(call==='place')orders.review.and.callFake(async(_contact:any,items:any)=>({items,total:3755,subtotal:3700,deliveryFee:0,bagFee:55}));
   const f=TestBed.createComponent(CheckoutComponent);const c=f.componentInstance;c.guestMode=true;c.form.setValue(details);f.detectChanges();
   await c.submitOrder();f.detectChanges();
   expect(c.signInRequired()).withContext(call).toBeTrue();expect(c.placedOrder).toBeNull();expect(cart.itemCount()).toBe(1);
   expect(f.nativeElement.querySelector('.sign-in-required a').getAttribute('href')).toContain('/login?returnTo=');f.destroy();
  }
 });
 it('preserves the completed form when OTP verification fails',async()=>{
  const f=TestBed.createComponent(CheckoutComponent);const c=f.componentInstance;c.guestMode=true;c.form.setValue(details);f.detectChanges();
  orders.sendGuestOtp.and.resolveTo({expiresAt:new Date(Date.now()+60000).toISOString(),serverTime:new Date().toISOString()});
  await c.submitOrder();c.otpCode.setValue('000000');orders.verifyGuest.and.rejectWith(new Error('Code is incorrect'));
  await c.verifyGuest();expect(c.details).toEqual(details);expect(c.otpError()).toBe('Code is incorrect');expect(c.guestOtpDialog.nativeElement.open).toBeTrue();expect(orders.place).not.toHaveBeenCalled();c.guestOtpDialog.nativeElement.close();f.destroy();
 });
 it('lets a guest sign in from the form, fills in the account and keeps the typed delivery details and promo code',async()=>{
  const f=TestBed.createComponent(CheckoutComponent);const c=f.componentInstance;c.guestMode=true;
  c.form.patchValue({name:'Typed name',email:'typed@example.test',address:'Typed Street 5',notes:'Ring twice'});c.promoCode.setValue('SAVE10');await c.applyPromo();f.detectChanges();
  const link=f.nativeElement.querySelector('.guest-sign-in a');expect(link.getAttribute('href')).toContain('/login?returnTo=');c.rememberGuestDetails();f.destroy();
  account.user.set(user);orders.review.and.resolveTo({items:cart.items(),total:3385,subtotal:3700,deliveryFee:0,bagFee:55,discountAmount:370});
  const resumed=TestBed.createComponent(CheckoutComponent);resumed.autoDetectChanges();await resumed.whenStable();const r=resumed.componentInstance;
  expect(r.details).toEqual({...details,address:'Typed Street 5',notes:'Ring twice'});expect(cart.itemCount()).toBe(1);
  expect(r.appliedPromo).toBe('SAVE10');expect(r.displayTotal).toBe(3385);expect(resumed.nativeElement.querySelector('.guest-sign-in')).toBeNull();expect(orders.place).not.toHaveBeenCalled();resumed.destroy();
 });
 it('offers cash and card on delivery, sends the choice and shows it on the placed order',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  const radios=[...f.nativeElement.querySelectorAll('.payment-option input')] as HTMLInputElement[];
  expect(radios.map(r=>r.value)).toEqual(['cod','card']);expect(radios[0].checked).toBeTrue();
  orders.review.and.resolveTo({items:cart.items(),total:3755,subtotal:3700,deliveryFee:0,bagFee:55});
  await c.reviewOrder();expect(orders.review.calls.mostRecent().args[0].paymentMethod).toBe('CashOnDelivery');
  radios[1].click();f.detectChanges();
  orders.place.and.resolveTo({id:'card',items:cart.items(),total:3755,paymentMethod:'CardOnDelivery',createdAt:new Date().toISOString()});await c.submitOrder();f.detectChanges();
  expect(orders.place.calls.mostRecent().args[0].paymentMethod).toBe('CardOnDelivery');
  expect(f.nativeElement.querySelector('.order-confirmation__receipt').textContent).toContain('Card on delivery');f.destroy();
 });
 it('keeps card on delivery while a guest signs in',()=>{
  const f=TestBed.createComponent(CheckoutComponent);f.componentInstance.guestMode=true;f.componentInstance.form.patchValue({payment:'card'});f.componentInstance.rememberGuestDetails();f.destroy();
  account.user.set(user);const resumed=TestBed.createComponent(CheckoutComponent);resumed.detectChanges();
  expect((resumed.nativeElement.querySelector('.payment-option input[value="card"]') as HTMLInputElement).checked).toBeTrue();resumed.destroy();
 });
 it('fills in the saved address when a guest signs in with an empty form',()=>{
  const f=TestBed.createComponent(CheckoutComponent);f.componentInstance.guestMode=true;f.detectChanges();f.componentInstance.rememberGuestDetails();f.destroy();
  account.user.set(user);const resumed=TestBed.createComponent(CheckoutComponent);resumed.detectChanges();
  expect(resumed.componentInstance.details).toEqual({...details,address:'Garden Road, Gujranwala'});resumed.destroy();
 });
 it('includes the bag fee in the total before and after the quote, outside the minimum order',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;const summary=()=>f.nativeElement.querySelector('.checkout-summary').textContent;
  expect(summary()).toContain('Bag fee');expect(summary()).toContain('Rs. 55');expect(c.displayTotal).toBe(3755);expect(cart.subtotal()).toBe(3700);
  orders.review.and.resolveTo({items:cart.items(),total:3755,subtotal:3700,deliveryFee:0,bagFee:55});
  orders.place.and.resolveTo({id:'bag',items:cart.items(),total:3755,bagFee:55,createdAt:new Date().toISOString()});await c.submitOrder();f.detectChanges();
  expect(alerts.confirmTotal).not.toHaveBeenCalled();expect(orders.place.calls.mostRecent().args[3]).toBe(3755);
  expect(f.nativeElement.querySelector('.order-confirmation__receipt').textContent).toContain('Rs. 55');f.destroy();
 });
 it('requires a full name from guests',async()=>{
  const f=TestBed.createComponent(CheckoutComponent);const c=f.componentInstance;c.guestMode=true;c.form.setValue({...details,name:'  '});f.detectChanges();
  await c.submitOrder();f.detectChanges();expect(orders.sendGuestOtp).not.toHaveBeenCalled();expect(f.nativeElement.querySelector('#name-error')).not.toBeNull();f.destroy();
 });
 it('sends the applied promo code and places the order at the discounted total',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.review.and.resolveTo({items:cart.items(),total:3385,subtotal:3700,deliveryFee:0,bagFee:55,discountAmount:370});
  c.promoCode.setValue(' save10 ');await c.applyPromo();f.detectChanges();
  expect(c.appliedPromo).toBe('SAVE10');expect(orders.review.calls.mostRecent().args[0].couponCode).toBe('SAVE10');
  expect(f.nativeElement.querySelector('.checkout-summary').textContent).toContain('Rs. 370');expect(c.displayTotal).toBe(3385);
  orders.place.and.resolveTo({id:'promo',items:cart.items(),total:3385,discountAmount:370,createdAt:new Date().toISOString()});await c.submitOrder();
  expect(alerts.confirmTotal).not.toHaveBeenCalled();expect(orders.place.calls.mostRecent().args[0].couponCode).toBe('SAVE10');expect(orders.place.calls.mostRecent().args[3]).toBe(3385);f.destroy();
 });
 it('shows the backend reason when a promo code is rejected and does not place the order',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.review.and.rejectWith(new CustomerApiError('Invalid or inactive promo code.',400,'coupon_invalid'));
  c.promoCode.setValue('NOPE');await c.applyPromo();f.detectChanges();
  expect(c.appliedPromo).toBe('');expect(f.nativeElement.querySelector('.promo-code__status').textContent).toContain('Invalid or inactive');expect(orders.place).not.toHaveBeenCalled();f.destroy();
 });
 it('checks a promo code with the coupon API while a signed-in address is still missing',async()=>{
  account.user.set({...user,address:'',city:''});const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.validateCoupon.and.resolveTo({isValid:true,message:'ok',discountAmount:370,coupanType:'Percentage'});c.promoCode.setValue('SAVE10');await c.applyPromo();
  expect(orders.validateCoupon).toHaveBeenCalledWith('SAVE10',3700);expect(orders.review).not.toHaveBeenCalled();expect(c.displayTotal).toBe(3385);
  cart.increaseQuantity(cart.items()[0].id);expect(c.displayDiscount).toBe(0);
  orders.validateCoupon.and.resolveTo({isValid:false,message:'Limit reached',discountAmount:0});await c.applyPromo();expect(c.appliedPromo).toBe('');expect(c.promoError).toBe('Limit reached');f.destroy();
 });
 it('offers sign in or guest checkout without asking guests to register',()=>{const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();expect(f.nativeElement.textContent).toContain('Continue as guest');expect(f.nativeElement.querySelector('#checkout-form')).toBeNull();f.destroy();});
 it('prefills saved customer details and skips guest verification',async()=>{account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();expect(f.componentInstance.details.email).toBe(user.email);expect(f.componentInstance.details.phone).toBe(user.phone);expect(f.componentInstance.details.address).toContain(user.city);orders.review.and.resolveTo({items:cart.items(),total:3755,subtotal:3700,deliveryFee:0,bagFee:55});await f.componentInstance.reviewOrder();expect(orders.sendGuestOtp).not.toHaveBeenCalled();expect(f.componentInstance.reviewReady).toBeTrue();f.destroy();});
 it('requires guest OTP before requesting an order review',async()=>{const f=TestBed.createComponent(CheckoutComponent);const c=f.componentInstance;c.guestMode=true;c.form.setValue(details);f.detectChanges();orders.sendGuestOtp.and.resolveTo({expiresAt:new Date(Date.now()+60000).toISOString(),serverTime:new Date().toISOString()});await c.reviewOrder();expect(orders.review).not.toHaveBeenCalled();expect(c.otpSeconds()).toBeGreaterThan(0);expect(c.guestOtpDialog.nativeElement.open).toBeTrue();c.guestOtpDialog.nativeElement.close();f.destroy();});
 it('keeps the basket on placement failure and only clears it after server confirmation',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.review.and.resolveTo({items:cart.items(),total:3805,subtotal:3700,deliveryFee:50,bagFee:55});await c.reviewOrder();
  orders.place.and.rejectWith(new Error('Offline'));await c.placeOrder();expect(cart.itemCount()).toBe(1);expect(c.placedOrder).toBeNull();
  orders.place.and.resolveTo({id:'real-order',items:c.reviewItems,total:3805,createdAt:new Date().toISOString()});await c.placeOrder();expect(cart.itemCount()).toBe(0);expect(c.placedOrder?.id).toBe('real-order');
  expect(orders.place.calls.first().args[2]).toBe(orders.place.calls.mostRecent().args[2]);await c.placeOrder();expect(orders.place).toHaveBeenCalledTimes(2);f.destroy();
 });
 it('rejects a changed basket before placing the order',async()=>{account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;orders.review.and.resolveTo({items:cart.items().map(i=>({...i})),total:3755});await c.reviewOrder();cart.increaseQuantity(cart.items()[0].id);await c.placeOrder();expect(orders.place).not.toHaveBeenCalled();expect(c.orderError).toContain('basket changed');f.destroy();});
 it('places from the delivery form without rendering a separate review screen',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.review.and.resolveTo({items:cart.items(),total:3755,subtotal:3700,deliveryFee:0,bagFee:55});orders.place.and.resolveTo({id:'order',items:cart.items(),total:3755,createdAt:new Date().toISOString()});
  await c.submitOrder();f.detectChanges();expect(orders.place).toHaveBeenCalledTimes(1);expect(f.nativeElement.querySelector('.checkout-review')).toBeNull();expect(f.nativeElement.querySelector('.order-confirmation')).not.toBeNull();f.destroy();
 });
 for(const customer of [null,user])it(`offers only Home after ${customer?'a signed-in':'a guest'} order and no return button in the summary`,async()=>{
  account.user.set(customer);orders.isGuestVerified.and.returnValue(true);const f=TestBed.createComponent(CheckoutComponent);const c=f.componentInstance;c.guestMode=!customer;c.form.setValue(details);f.detectChanges();
  const summary=f.nativeElement.querySelector('.checkout-summary');expect(summary.textContent).toContain('Place order');expect(summary.textContent).not.toContain('Return to basket');
  orders.review.and.resolveTo({items:cart.items(),total:3755,subtotal:3700,deliveryFee:0,bagFee:55});orders.place.and.resolveTo({id:'order',items:cart.items(),total:3755,createdAt:new Date().toISOString()});
  await c.submitOrder();f.detectChanges();const actions=f.nativeElement.querySelectorAll('.order-confirmation__actions a,.order-confirmation__actions button');
  expect(actions.length).toBe(1);expect(actions[0].textContent.trim()).toBe('Home');expect(actions[0].getAttribute('href')).toBe('/');expect(actions[0].classList).toContain('checkout-primary');f.destroy();
 });
 it('shows changed fees inline and asks for confirmation before placing',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.review.and.resolveTo({items:cart.items(),total:3805,subtotal:3700,deliveryFee:50,bagFee:55});await c.submitOrder();f.detectChanges();expect(orders.place).not.toHaveBeenCalled();expect(f.nativeElement.querySelector('#checkout-form')).not.toBeNull();expect(f.nativeElement.querySelector('.checkout-review')).toBeNull();expect(alerts.confirmTotal).toHaveBeenCalledWith('Rs. 3,805');f.destroy();
 }); it('keeps guest checkout on the current page without reopening the basket',async()=>{
  const navigation=TestBed.inject(NavigationContextService);navigation.shoppingPage.set('/shop?brand=Brand');const resume=spyOn(navigation,'returnAfterLogin').and.resolveTo(true);
  const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();await f.componentInstance.continueAsGuest();expect(orders.guestCheckoutChosen()).toBeTrue();expect(resume).not.toHaveBeenCalled();expect(cart.isDrawerOpen()).toBeFalse();f.destroy();
  const next=TestBed.createComponent(CheckoutComponent);next.detectChanges();expect(next.nativeElement.querySelector('#checkout-form')).not.toBeNull();expect(next.nativeElement.querySelector('.checkout-entry')).toBeNull();next.destroy();
 }); it('confirms updated fees in the dialog and places immediately after confirmation',async()=>{
  account.user.set(user);alerts.confirmTotal.and.resolveTo(true);
  const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.review.and.resolveTo({items:cart.items(),total:3805,subtotal:3700,deliveryFee:50,bagFee:55});
  orders.place.and.resolveTo({id:'fee-order',items:cart.items(),total:3805,createdAt:new Date().toISOString()});
  await c.submitOrder();f.detectChanges();
  expect(orders.place).toHaveBeenCalledTimes(1);expect(c.placedOrder?.id).toBe('fee-order');
  expect(f.nativeElement.querySelector('.order-confirmation')).not.toBeNull();f.destroy();
 });
 it('retries uncertain placement with the same key without reviewing already depleted stock',async()=>{
  account.user.set(user);const f=TestBed.createComponent(CheckoutComponent);f.detectChanges();const c=f.componentInstance;
  orders.review.and.resolveTo({items:cart.items(),total:3755,subtotal:3700,deliveryFee:0,bagFee:55});
  orders.place.and.rejectWith(new Error('Connection timed out'));
  await c.submitOrder();expect(alerts.show).toHaveBeenCalledWith('Connection timed out','error');
  orders.place.and.resolveTo({id:'saved-order',items:cart.items(),total:3755,createdAt:new Date().toISOString()});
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
  orders.review.and.resolveTo({items:cart.items(),total:3755,subtotal:3700,deliveryFee:0,bagFee:55});
  orders.place.and.resolveTo({id:'immediate-receipt',orderNo:'AL-261218-0001',items:cart.items(),total:3755,createdAt:new Date().toISOString()});
  await f.componentInstance.submitOrder();await f.whenStable();
  expect(f.nativeElement.querySelector('.order-confirmation')).not.toBeNull();
  expect(f.nativeElement.textContent).toContain('AL-261218-0001');expect(f.nativeElement.textContent).not.toContain('immediate-receipt');f.destroy();
 });});
