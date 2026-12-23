import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { MobileBasketComponent } from './mobile-basket.component';
import { CartService } from '../../services/cart.service';

describe('Dedicated mobile basket',()=>{
 it('keeps quantities editable, offers only checkout and proceeds to checkout with no drawer',async()=>{
  TestBed.configureTestingModule({imports:[MobileBasketComponent],providers:[provideRouter([])]});
  const cart=TestBed.inject(CartService);cart.clearCart();cart.addItem({id:'basket-test',name:'Fresh item',price:3700});cart.dismissToast();
  const navigate=spyOn(TestBed.inject(Router),'navigateByUrl').and.resolveTo(true);
  const f=TestBed.createComponent(MobileBasketComponent);f.detectChanges();
  expect(f.nativeElement.querySelector('.brand-page-title #basket-title').textContent).toBe('YOUR BASKET');
  f.nativeElement.querySelector('button[aria-label="Increase Fresh item"]').click();expect(cart.itemCount()).toBe(2);
  expect(f.nativeElement.querySelector('.basket-continue')).toBeNull();expect(f.nativeElement.querySelectorAll('footer button').length).toBe(1);
  expect(f.nativeElement.querySelector('.basket-screen__items app-min-order-progress')).toBeNull();expect(f.nativeElement.querySelector('.basket-screen__body--filled > app-min-order-progress')).not.toBeNull();
  await f.componentInstance.checkout();expect(navigate).toHaveBeenCalledWith('/checkout');expect(cart.isDrawerOpen()).toBeFalse();expect(cart.checkoutInProgress()).toBeFalse();
  cart.clearCart();f.destroy();
 });
});
