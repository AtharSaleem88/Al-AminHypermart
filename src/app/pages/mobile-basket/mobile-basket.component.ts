import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { NavigationContextService } from '../../services/navigation-context.service';
import { ProductImageDirective } from '../../component/product-image.directive';
import { MinOrderProgressComponent } from '../../component/min-order-progress/min-order-progress.component';

@Component({selector:'app-mobile-basket',standalone:true,imports:[RouterLink,ProductImageDirective,MinOrderProgressComponent],styleUrl:'./mobile-basket.component.scss',template:`
  <section class="basket-screen" aria-labelledby="basket-title">
    <header><button class="basket-back" type="button" (click)="back()" aria-label="Back to shopping"><i class="ph ph-arrow-left" aria-hidden="true"></i></button><div><h1 id="basket-title">Your basket</h1><p>{{ cart.itemCount() }} items, picked by you.</p></div><img src="assets/images/logo/brand-smile-clean.svg" alt="" /></header>
    <div class="basket-screen__body">
      @if (cart.items().length) {
        <app-min-order-progress [compact]="true" />
        <div class="basket-screen__items">
          @for (item of cart.items(); track item.id) {
            <article class="basket-line">
              <img [appProductImage]="item.image" [alt]="item.name" />
              <div class="basket-line__copy"><a [routerLink]="['/shop/product',item.id]">{{ item.name }}</a><p>{{ cart.formatRs(item.unitPrice) }} each</p>
                <div class="basket-line__controls"><strong>{{ cart.formatRs(item.unitPrice*item.quantity) }}</strong><div class="simple-qty-control"><button type="button" class="simple-qty-control__btn" (click)="cart.decreaseQuantity(item.id)" [attr.aria-label]="'Decrease '+item.name">−</button><span class="simple-qty-control__count" aria-live="polite">{{ item.quantity }}</span><button type="button" class="simple-qty-control__btn" (click)="cart.increaseQuantity(item.id)" [attr.aria-label]="'Increase '+item.name">+</button></div></div>
              </div>
              <button type="button" class="basket-remove" (click)="cart.removeItem(item.id)" [attr.aria-label]="'Remove '+item.name"><i class="ph ph-trash" aria-hidden="true"></i></button>
            </article>
          }
        </div>
      } @else {<div class="basket-screen__empty"><img src="assets/images/logo/brand-smile-clean.svg" alt="" /><h2>Your basket is waiting.</h2><p>Add your favourites to get started.</p></div>}
    </div>
    <footer><div class="basket-screen__total"><span>Subtotal · {{ cart.itemCount() }} items</span><strong>{{ cart.formatRs(cart.subtotal()) }}</strong></div>
      @if (cart.items().length) {<button type="button" class="basket-checkout" (click)="checkout()" [disabled]="cart.checkoutInProgress()">Checkout <i class="ph ph-arrow-right" aria-hidden="true"></i></button>}
      <button type="button" class="basket-continue" (click)="back()">Continue shopping</button>
    </footer>
  </section>`})
export class MobileBasketComponent {
  readonly cart=inject(CartService);
  private readonly router=inject(Router);
  private readonly navigation=inject(NavigationContextService);
  private readonly returnTo=this.navigation.safeDestination(this.router.getCurrentNavigation()?.extras.state?.['basketReturnTo'])??this.navigation.shoppingPage();
  constructor(){this.cart.closeDrawer();void this.cart.refreshImages();}
  back():void {void this.router.navigateByUrl(this.returnTo.split('?')[0]==='/basket'?'/shop':this.returnTo);}
  async checkout():Promise<void> {if(!this.cart.beginCheckout())return;try{await this.router.navigateByUrl('/checkout');}finally{this.cart.endCheckout();}}
}
