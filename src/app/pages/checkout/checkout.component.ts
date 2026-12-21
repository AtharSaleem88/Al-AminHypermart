import { ProductImageDirective } from '../../component/product-image.directive';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, ElementRef, ViewChild, inject, effect, signal, OnDestroy, DestroyRef, ChangeDetectorRef } from '@angular/core';
import { AlertService } from '../../services/alert.service';
import { CustomerApiError } from '../../services/customer-api.service';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { CartItem, CartService } from '../../services/cart.service';
import { MinOrderProgressComponent } from '../../component/min-order-progress/min-order-progress.component';
import { AccountService } from '../../services/account.service';
import { CheckoutContact, OrderReceipt, OrderService } from '../../services/order.service';
function phoneNumber(control:AbstractControl):ValidationErrors|null { const value=String(control.value??'');const digits=value.replace(/\D/g,'');return /^\+?[\d\s()-]+$/.test(value)&&digits.length>=10&&digits.length<=15?null:{phone:true}; }
@Component({selector:'app-checkout',standalone:true,imports: [ProductImageDirective, CommonModule,RouterLink,ReactiveFormsModule,MinOrderProgressComponent],templateUrl:'./checkout.component.html',styleUrl:'./checkout.component.scss'})
export class CheckoutComponent implements OnDestroy {
 readonly account=inject(AccountService);
 readonly cartService=inject(CartService);
 readonly orders=inject(OrderService);
 private readonly alerts=inject(AlertService);
 private readonly changes=inject(ChangeDetectorRef);
 private destroyed=false;
 private pendingPlacement='';
 private snapshot(){return JSON.stringify({contact:this.contact(),items:this.cartService.items().map(i=>({id:i.id,quantity:i.quantity}))});}
 private showError(message:string,kind:'error'|'warning'|'info'='error'){this.orderError=message;this.alerts.show(message,kind);this.changes.markForCheck();}
 @ViewChild('confirmationTitle') set confirmationTitle(element:ElementRef<HTMLElement>|undefined) { element?.nativeElement.focus(); }
 @ViewChild('guestOtpDialog') guestOtpDialog!:ElementRef<HTMLDialogElement>;
 private fb=inject(NonNullableFormBuilder);
 readonly form=this.fb.group({email:['',[Validators.required,Validators.email]],phone:['',[Validators.required,phoneNumber]],address:['',[Validators.required,Validators.pattern(/\S/),Validators.maxLength(450)]],apartment:['',Validators.maxLength(48)],notes:['',Validators.maxLength(500)],payment:['cod',Validators.required]});
 readonly otpCode=this.fb.control('',[Validators.required,Validators.pattern(/^\d{6}$/)]);
 readonly otpSeconds=signal(0);readonly otpBusy=signal(false);readonly otpError=signal('');
 readonly signInRequired=signal(false);
 private guestError(error:unknown,fallback:string):void {
  const message=error instanceof Error?error.message:fallback;
  this.otpError.set(message);
  if(error instanceof CustomerApiError && error.code==='signin_required') {
   this.signInRequired.set(true);this.guestMode=true;
   this.guestOtpDialog?.nativeElement.close();clearInterval(this.otpTimer);
   this.showError(message,'warning');
  } else this.showError(message);
 }
 get guestMode(){return this.orders.guestCheckoutChosen();}
 set guestMode(value:boolean){this.orders.guestCheckoutChosen.set(value);}
 async continueAsGuest():Promise<void>{this.guestMode=true;this.cartService.closeDrawer();}
 rememberGuestDetails():void {this.orders.checkoutDraft.set(this.details);}
 reviewing=false;reviewReady=false;reviewItems:CartItem[]=[];reviewTotal=0;reviewSubtotal=0;reviewDelivery=0;reviewBag=0;
 attempted=false;placingOrder=false;orderError='';placedOrder:OrderReceipt|null=null;
 private reviewKey='';private reviewedContact:CheckoutContact|null=null;
 private otpDeadline=0;private otpTimer?:ReturnType<typeof setInterval>;private otpContact={email:'',phone:''};
 constructor(){
  void this.cartService.refreshImages();
  const draft=this.orders.checkoutDraft?.();const user=this.account.user();
  if(draft && (!user || user.email.toLowerCase()===draft.email.trim().toLowerCase()))this.form.patchValue(draft);
  this.orders.checkoutDraft?.set(null);
  this.form.valueChanges.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(()=>this.reviewReady=false);
  this.form.controls.email.valueChanges.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(()=>this.signInRequired.set(false));
  effect(()=>{const user=this.account.user();if(!user)return;this.form.patchValue({email:user.email,phone:user.phone||this.details.phone,address:this.details.address||[user.address,user.city].filter(Boolean).join(', ')});});
 }
 get details(){return this.form.getRawValue();}
 private contact():CheckoutContact {const d=this.details;return {email:d.email.trim().toLowerCase(),phone:d.phone.trim(),address:[d.address,d.apartment].filter(Boolean).join(', '),notes:d.notes};}
 get guestVerified(){return this.orders.isGuestVerified(this.details.email,this.details.phone);}
 get requiresGuestVerification(){return !this.account.user()&&!this.guestVerified;}
 invalid(name:keyof typeof this.form.controls){const field=this.form.controls[name];return field.invalid&&(field.touched||this.attempted);}
 async sendGuestOtp():Promise<void>{
  if(this.otpBusy())return;this.orderError='';this.otpError.set('');this.attempted=true;this.form.markAllAsTouched();
  if(this.form.invalid){this.showError('Please complete your contact and delivery details before verifying your email.','warning');return;}
  if(!this.cartService.items().length||!this.cartService.isMinimumMet()){this.showError('The minimum order is Rs. 3,000.','warning');return;}
  this.otpBusy.set(true);
  try{const {email,phone}=this.contact();const challenge=await this.orders.sendGuestOtp(email,phone);this.otpContact={email,phone};this.otpDeadline=Date.now()+Math.min(60000,Date.parse(challenge.expiresAt)-Date.parse(challenge.serverTime));this.otpCode.reset();clearInterval(this.otpTimer);const tick=()=>{this.otpSeconds.set(Math.max(0,Math.ceil((this.otpDeadline-Date.now())/1000)));if(!this.otpSeconds())clearInterval(this.otpTimer);};tick();this.otpTimer=setInterval(tick,250);if(!this.guestOtpDialog.nativeElement.open)this.guestOtpDialog.nativeElement.showModal();}
  catch(e){this.guestError(e,'Could not send code.');}finally{this.otpBusy.set(false);this.changes.markForCheck();}
 }
 async verifyGuest():Promise<void>{
  if(this.otpBusy()||this.otpCode.invalid||!this.otpSeconds())return;this.otpBusy.set(true);this.otpError.set('');
  try{await this.orders.verifyGuest(this.otpContact.email,this.otpContact.phone,this.otpCode.value);if(this.destroyed)return;this.guestMode=true;this.guestOtpDialog.nativeElement.close();clearInterval(this.otpTimer);if(!this.guestVerified){this.showError('Your contact details changed. Please verify your current email and mobile number.','warning');return;}await this.reviewOrder();}
  catch(e){this.guestError(e,'Verification failed.');}finally{this.otpBusy.set(false);this.changes.markForCheck();}
 }
 async reviewOrder():Promise<void>{
  if(this.reviewing)return;this.reviewReady=false;this.orderError='';this.attempted=true;this.form.markAllAsTouched();
  if(!this.account.ready()||(!this.account.user()&&!this.guestMode)||!this.cartService.items().length)return;
  if(this.form.invalid){this.showError('Please check the highlighted contact and delivery fields.','warning');return;}
  if(!this.cartService.isMinimumMet()){this.showError('The minimum order is Rs. 3,000.','warning');return;}
  if(!this.account.user()&&!this.guestVerified){await this.sendGuestOtp();return;}
  this.reviewing=true;
  try{this.reviewKey ||= crypto.randomUUID();const contact=this.contact();const quote=await this.orders.review(contact,this.cartService.items(),this.reviewKey);this.reviewItems=quote.items;this.reviewTotal=quote.total;this.reviewSubtotal=quote.subtotal;this.reviewDelivery=quote.deliveryFee;this.reviewBag=quote.bagFee;this.reviewedContact=contact;this.reviewReady=true;}
  catch(e){this.showError(e instanceof Error?e.message:'Unable to check your order.');}finally{this.reviewing=false;this.changes.markForCheck();}
 }
 async submitOrder():Promise<void>{
  if(this.reviewing||this.placingOrder||this.placedOrder)return;
  // Retry an uncertain placement with the same key before rechecking depleted stock.
  if(this.reviewReady&&this.pendingPlacement===this.snapshot()){await this.placeOrder();return;}
  const displayedTotal=this.reviewReady?this.reviewTotal:this.cartService.subtotal();
  await this.reviewOrder();if(!this.reviewReady)return;
  if(displayedTotal!==this.reviewTotal&&!await this.alerts.confirmTotal(this.cartService.formatRs(this.reviewTotal)))return;
  await this.placeOrder();
 }
 async placeOrder():Promise<void>{
  if(!this.reviewReady||this.placingOrder||this.placedOrder||!this.reviewedContact)return;
  const current=this.cartService.items();if(current.length!==this.reviewItems.length||!this.reviewItems.every(r=>current.some(i=>i.id===r.id&&i.quantity===r.quantity))){this.showError('Your basket changed. Check your items and place your order again.','warning');return;}
  this.placingOrder=true;this.orderError='';
  this.pendingPlacement=this.snapshot();
  try{this.placedOrder=await this.orders.place(this.reviewedContact,this.reviewItems,this.reviewKey,this.reviewTotal);this.cartService.clearCart();this.reviewReady=false;this.form.reset();}
  catch(e){this.showError(e instanceof Error?e.message:'Unable to place your order. Your basket is safe.');}finally{this.placingOrder=false;if(!this.destroyed)this.changes.markForCheck();}
 }
 ngOnDestroy(){this.destroyed=true;clearInterval(this.otpTimer);}
}
