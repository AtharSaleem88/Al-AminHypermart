import { Injectable, inject, signal } from '@angular/core';
import { CartItem } from './cart.service';
import { AccountService, OtpChallenge } from './account.service';
export interface OrderReceipt { id:string; orderNo?:string; reference?:string; createdAt:string; items:CartItem[]; total:number; subtotal?:number; deliveryFee?:number; bagFee?:number; }
export interface CheckoutContact { email:string;phone:string;address:string;notes:string; }
export interface CheckoutQuote { items:CartItem[];total:number;subtotal:number;deliveryFee:number;bagFee:number; }
@Injectable({providedIn:'root'})
export class OrderService {
  readonly guestCheckoutChosen=signal(false);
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
  sendGuestOtp(email:string,phone:string):Promise<OtpChallenge> { return this.account.authenticatedRequest('Checkout/SendOtp',{email,phone}); }
  async verifyGuest(email:string,phone:string,code:string):Promise<void> {
    const result=await this.account.authenticatedRequest<{token:string;expiresAt:string}>('Checkout/Verify',{email,phone,code});
    this.guestToken=result.token; this.guestExpires=Date.parse(result.expiresAt); this.verifiedContact.set(this.contactKey(email,phone));
  }
  private request(details:CheckoutContact,items:CartItem[],key:string,total=0) {
    return {...details,email:details.email.trim().toLowerCase(),phone:details.phone.trim(),guestToken:this.account.user()?undefined:this.guestToken,key,expectedTotal:total,items:items.map(i=>({id:i.id,quantity:i.quantity}))};
  }
  review(details:CheckoutContact,items:CartItem[],key:string):Promise<CheckoutQuote> { return this.account.authenticatedRequest('Checkout/Review',this.request(details,items,key)); }
  async place(details:CheckoutContact,items:CartItem[],key:string,total:number):Promise<OrderReceipt> {
    const order=await this.account.authenticatedRequest<OrderReceipt>('Checkout/Place',this.request(details,items,key,total));
    if(this.account.user() && this.historyCustomer()===this.account.user()!.id) this.history.update(rows=>[order,...rows.filter(o=>o.id!==order.id)]);
    return order;
  }
  loadHistory(force=false):Promise<void> {
    const id=this.account.user()?.id; if(!id)return Promise.resolve();
    if(this.historyRequest && this.historyRequestCustomer===id)return this.historyRequest;
    if(!force && this.historyCustomer()===id && !this.historyError())return Promise.resolve();
    const revision=++this.historyRevision;
    this.historyRequestCustomer=id;this.historyLoading.set(true);this.historyError.set('');
    this.historyRequest=this.account.authenticatedRequest<OrderReceipt[]>('Checkout/Orders',undefined,'GET')
      .then(rows=>{if(revision===this.historyRevision && this.account.user()?.id===id){this.history.set(rows);this.historyCustomer.set(id);}})
      .catch(error=>{if(revision===this.historyRevision && this.account.user()?.id===id)this.historyError.set(error instanceof Error?error.message:'Unable to load orders. Please try again.');})
      .finally(()=>{if(revision===this.historyRevision){this.historyLoading.set(false);this.historyRequest=undefined;}});
    return this.historyRequest;
  }
  accountHistory():OrderReceipt[] { return this.account.user()?.id===this.historyCustomer()?this.history():[]; }
}
