import { TestBed } from '@angular/core/testing';
import { CartService } from './cart.service';
import { CustomerApiService } from './customer-api.service';

describe('Saved basket product images',()=>{
 it('uses the dedicated mobile basket destination while retaining the desktop drawer',()=>{
  TestBed.configureTestingModule({providers:[{provide:CustomerApiService,useValue:{request:()=>Promise.resolve({})}}]});
  const cart=TestBed.inject(CartService);cart.clearCart();
  const media=spyOn(window,'matchMedia').and.returnValue({matches:true} as MediaQueryList);const open=jasmine.createSpy('mobile basket');cart.setMobileBasketOpener(open);
  cart.openDrawer();expect(open).toHaveBeenCalledTimes(1);expect(cart.isDrawerOpen()).toBeFalse();
  cart.beginCheckout();cart.openDrawer();expect(open).toHaveBeenCalledTimes(1);cart.endCheckout();
  media.and.returnValue({matches:false} as MediaQueryList);cart.openDrawer();expect(cart.isDrawerOpen()).toBeTrue();cart.closeDrawer();
 });
 it('refreshes image URLs in one batch without changing basket quantities or prices',async()=>{
  const id='11111111-1111-1111-1111-111111111111';
  const api={request:jasmine.createSpy('images').and.resolveTo({[id]:'https://images.example.test/actual-product.webp'})};
  TestBed.configureTestingModule({providers:[{provide:CustomerApiService,useValue:api}]});
  const cart=TestBed.inject(CartService);cart.clearCart();cart.addItem({id,name:'Product',price:1500,image:'old-image.jpg'},2);cart.dismissToast();
  await cart.refreshImages();await cart.refreshImages();
  expect(api.request).toHaveBeenCalledTimes(1);expect(cart.items()[0].image).toContain('actual-product.webp');
  expect(cart.items()[0].quantity).toBe(2);expect(cart.items()[0].unitPrice).toBe(1500);cart.clearCart();
 });
});
