import { Injectable, inject, signal } from '@angular/core';
import { CartItem } from './cart.service';
import { AccountService, OtpChallenge } from './account.service';
import { CustomerApiError, loadErrorMessage } from './customer-api.service';
export interface OrderReceipt { id:string; orderNo?:string; reference?:string; createdAt:string; items:CartItem[]; total:number; subtotal?:number; deliveryFee?:number; bagFee?:number; discountAmount?:number; paymentMethod?:string|number; status?:string; }
export function orderPaymentLabel(method:OrderReceipt['paymentMethod']):string {
  switch(String(method ?? '').toLowerCase()) {
    case '1': case 'cashondelivery': return 'Cash on delivery';
    case '2': case 'jazzcash': return 'JazzCash';
    case '3': case 'creditcard': return 'Credit card';
    case '4': case 'cardondelivery': return 'Card on delivery';
    default: return 'Not specified';
  }
}
/** Customer wording for the backend OrderStatus, matching the admin portal. Empty when the server sent no status. */
export function orderStatusLabel(status:OrderReceipt['status']):string {
  switch(status) {
    case 'Received': case 'Modified': return 'Placed';
    case 'Accepted': return 'Accepted';
    case 'AssignedToRider': return 'Rider assigned';
    case 'Completed': return 'Delivered';
    case 'Cancelled': return 'Cancelled';
    default: return status ?? '';
  }
}
/** Shown before the server quote arrives; the backend sets the amount actually charged (Checkout:BagFee, default 55). */
export const BAG_FEE=55;
export interface CheckoutContact { name:string;email:string;phone:string;address:string;notes:string;couponCode?:string;paymentMethod?:'CashOnDelivery'|'CardOnDelivery'; }
export interface CheckoutDraft extends CheckoutContact {apartment:string;payment:string;}
export interface CheckoutQuote { items:CartItem[];total:number;subtotal:number;deliveryFee:number;bagFee:number;discountAmount?:number; }
export interface CouponCheck { isValid:boolean;message:string;discountAmount:number;coupanType?:string; }
@Injectable({providedIn:'root'})
export class OrderService {
  readonly guestCheckoutChosen=signal(false);
  readonly checkoutDraft=signal<CheckoutDraft|null>(null);
  private account=inject(AccountService);
  readonly history=signal<OrderReceipt[]>([]);
  private historyCustomer=signal('');
  readonly historyLoading=signal(false);
  readonly historyError=signal('');
  private historyRequest?:Promise<void>;
  private historyRequestCustomer='';
  private historyRevision=0;
  private guestToken='';
  readonly verifiedContact=signal('');
  private contactKey(email:string,phone:string) { return email.trim().toLowerCase()+'|'+phone.trim(); }
  isGuestVerified(email:string,phone:string):boolean { return !!this.guestToken && this.verifiedContact()===this.contactKey(email,phone) && Date.now()<this.guestExpires; }
  private guestExpires=0;
  sendGuestOtp(email:string,phone:string):Promise<OtpChallenge> { return this.account.authenticatedRequest('checkout/send-otp',{email,phone}); }
  async verifyGuest(email:string,phone:string,code:string):Promise<void> {
    const result=await this.account.authenticatedRequest<{token:string;expiresAt:string}>('checkout/verify',{email,phone,code});
    this.guestToken=result.token; this.guestExpires=Date.parse(result.expiresAt); this.verifiedContact.set(this.contactKey(email,phone));
  }
  private request(details:CheckoutContact,items:CartItem[],key:string,total=0) {
    return {...details,clientPlatform:'web',name:details.name.trim(),email:details.email.trim().toLowerCase(),phone:details.phone.trim(),guestToken:this.account.user()?undefined:this.guestToken,key,expectedTotal:total,items:items.map(i=>({id:i.id,quantity:i.quantity}))};
  }
  validateCoupon(code:string,orderTotal:number):Promise<CouponCheck> { return this.account.authenticatedRequest('coupons/validate',{code,orderTotal}); }
  review(details:CheckoutContact,items:CartItem[],key:string):Promise<CheckoutQuote> { return this.account.authenticatedRequest('checkout/review',this.request(details,items,key)); }
  async place(details:CheckoutContact,items:CartItem[],key:string,total:number):Promise<OrderReceipt> {
    const request=this.request(details,items,key,total);
    let order:OrderReceipt;
    try {order=await this.account.authenticatedRequest<OrderReceipt>('checkout/place',request);}
    catch(error) {
      if(!(error instanceof CustomerApiError) || error.status!==0)throw error;
      // The server may have committed before the connection failed. Reuse the exact key/body.
      try {order=await this.account.authenticatedRequest<OrderReceipt>('checkout/place',request);}
      catch(retryError) {
        if(retryError instanceof CustomerApiError && retryError.status===0)throw new Error('We could not confirm the order response. Your basket is saved. Retry to recover the same order, or check your order history before starting a new checkout.');
        throw retryError;
      }
    }
    if(this.account.user() && this.historyCustomer()===this.account.user()!.id) this.history.update(rows=>[order,...rows.filter(o=>o.id!==order.id)]);
    return order;
  }
  loadHistory(force=false):Promise<void> {
    const id=this.account.user()?.id; if(!id)return Promise.resolve();
    if(this.historyRequest && this.historyRequestCustomer===id)return this.historyRequest;
    if(!force && this.historyCustomer()===id && !this.historyError())return Promise.resolve();
    const revision=++this.historyRevision;
    this.historyRequestCustomer=id;this.historyLoading.set(true);this.historyError.set('');
    this.historyRequest=this.account.authenticatedRequest<OrderReceipt[]>('customers/me/orders',undefined,'GET')
      .then(rows=>{if(revision===this.historyRevision && this.account.user()?.id===id){this.history.set(rows);this.historyCustomer.set(id);}})
      .catch(error=>{if(revision===this.historyRevision && this.account.user()?.id===id)this.historyError.set(loadErrorMessage(error));})
      .finally(()=>{if(revision===this.historyRevision){this.historyLoading.set(false);this.historyRequest=undefined;}});
    return this.historyRequest;
  }
  accountHistory():OrderReceipt[] { return this.account.user()?.id===this.historyCustomer()?this.history():[]; }
}
