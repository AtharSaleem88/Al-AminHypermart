import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { Router, NavigationEnd } from '@angular/router';
import { ViewportScroller } from '@angular/common';
import { NavigationContextService } from './navigation-context.service';
import { CartService } from './cart.service';
describe('Return to shopping after login',()=>{
 it('remembers the previous page including filters and returns at the top with no stale drawer',async()=>{
  const events=new Subject<any>();const router={url:'/shop?category=real&subcategory=child',events,navigateByUrl:jasmine.createSpy('navigate').and.resolveTo(true)};
  const cart={closeDrawer:jasmine.createSpy('close'),dismissToast:jasmine.createSpy('dismiss')};const viewport={scrollToPosition:jasmine.createSpy('top')};
  TestBed.configureTestingModule({providers:[{provide:Router,useValue:router},{provide:CartService,useValue:cart},{provide:ViewportScroller,useValue:viewport}]});const service=TestBed.inject(NavigationContextService);
  events.next(new NavigationEnd(1,'/login','/login'));expect(service.previousPage()).toBe('/shop?category=real&subcategory=child');
  await service.returnAfterLogin(service.previousPage());expect(router.navigateByUrl).toHaveBeenCalledWith('/shop?category=real&subcategory=child');expect(viewport.scrollToPosition).toHaveBeenCalledWith([0,0]);expect(cart.closeDrawer).toHaveBeenCalled();
 });
 it('rejects external destinations and auth redirect loops',()=>{
  const events=new Subject<any>();TestBed.configureTestingModule({providers:[{provide:Router,useValue:{url:'/',events}},{provide:CartService,useValue:{closeDrawer:()=>{}}}]});const service=TestBed.inject(NavigationContextService);
  for(const path of ['https://external.test','//external.test','/\\external.test','/login?returnTo=/shop','/reset-password','/create-account'])expect(service.safeDestination(path)).toBeNull();
  expect(service.safeDestination('/shop?brand=Brand#products')).toBe('/shop?brand=Brand');
 });
 it('opens the basket once only when resuming checkout, and closes it on normal navigation',async()=>{
  const events=new Subject<any>();const router={url:'/shop?brand=Brand',events,navigateByUrl:jasmine.createSpy('navigate').and.resolveTo(true)};
  const cart={closeDrawer:jasmine.createSpy('close'),openDrawer:jasmine.createSpy('open'),dismissToast:()=>{}};
  TestBed.configureTestingModule({providers:[{provide:Router,useValue:router},{provide:CartService,useValue:cart}]});const service=TestBed.inject(NavigationContextService);
  events.next(new NavigationEnd(1,'/checkout','/checkout'));events.next(new NavigationEnd(2,'/login','/login'));expect(service.shoppingPage()).toBe('/shop?brand=Brand');
  await service.returnAfterLogin(service.shoppingPage(),true);expect(cart.openDrawer).toHaveBeenCalledTimes(1);
  events.next(new NavigationEnd(3,'/account/orders','/account/orders'));expect(cart.openDrawer).toHaveBeenCalledTimes(1);expect(cart.closeDrawer).toHaveBeenCalled();
 });});

describe('Checkout login destination',()=>{
 it('returns to checkout at the top without reopening the drawer even with an old basket flag',async()=>{
  const events=new Subject<any>();const router={url:'/login',events,navigateByUrl:jasmine.createSpy('navigate').and.resolveTo(true)};
  const cart={closeDrawer:jasmine.createSpy('close'),openDrawer:jasmine.createSpy('open'),dismissToast:()=>{}};
  const viewport={scrollToPosition:jasmine.createSpy('scroll')};
  TestBed.configureTestingModule({providers:[{provide:Router,useValue:router},{provide:CartService,useValue:cart},{provide:ViewportScroller,useValue:viewport}]});
  await TestBed.inject(NavigationContextService).returnAfterLogin('/checkout',true);
  expect(router.navigateByUrl).toHaveBeenCalledWith('/checkout');expect(cart.openDrawer).not.toHaveBeenCalled();expect(viewport.scrollToPosition).toHaveBeenCalledWith([0,0]);
 });
});
