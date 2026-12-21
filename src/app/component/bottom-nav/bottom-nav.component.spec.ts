import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { BottomNavComponent } from './bottom-nav.component';
import { AccountService } from '../../services/account.service';
import { StorefrontService } from '../../services/storefront.service';
import { CartService } from '../../services/cart.service';

describe('Mobile product search',()=>{
 it('opens the shared search page directly without a second search overlay',()=>{
  TestBed.configureTestingModule({imports:[BottomNavComponent],providers:[provideRouter([]),{provide:AccountService,useValue:{user:signal(null),ready:signal(true)}},{provide:StorefrontService,useValue:{categories:signal([]),loadCategories:()=>Promise.resolve()}}]});
  const router=TestBed.inject(Router);const navigate=spyOn(router,'navigate').and.resolveTo(true);
  const navigateByUrl=spyOn(router,'navigateByUrl').and.resolveTo(true);
  const f=TestBed.createComponent(BottomNavComponent);f.componentInstance.openSearch();f.detectChanges();
  expect(navigate).toHaveBeenCalledOnceWith(['/shop'],{queryParams:{search:'1'}});
  spyOnProperty(router,'url','get').and.returnValue('/shop?search=1');f.detectChanges();
  const nav=f.nativeElement.querySelector('nav');expect(nav.hasAttribute('inert')).toBeFalse();
  expect(f.componentInstance.activeTab).toBe(1);
  expect(nav.querySelector('[aria-label="Search products"]').getAttribute('aria-current')).toBe('page');
  (nav.querySelector('a[href="/categories"]') as HTMLAnchorElement).click();f.detectChanges();
  expect(navigateByUrl).toHaveBeenCalledWith('/categories');expect(f.nativeElement.querySelector('.mobile-search-modal')).toBeNull();expect(document.body.classList.contains('overflow-hidden')).toBeFalse();f.destroy();
 });
 it('tracks a horizontal swipe, activates its tab once, and ignores vertical gestures',fakeAsync(()=>{
  TestBed.configureTestingModule({imports:[BottomNavComponent],providers:[provideRouter([]),{provide:AccountService,useValue:{user:signal(null),ready:signal(true)}},{provide:StorefrontService,useValue:{categories:signal([]),loadCategories:()=>Promise.resolve()}}]});
  const navigate=spyOn(TestBed.inject(Router),'navigateByUrl').and.resolveTo(true);
  const f=TestBed.createComponent(BottomNavComponent);const component=f.componentInstance;
  const target={getBoundingClientRect:()=>({width:300}),setPointerCapture:jasmine.createSpy('capture')};
  const event=(x:number,y=10)=>({pointerId:1,pointerType:'touch',isPrimary:true,clientX:x,clientY:y,currentTarget:target,preventDefault:()=>{}} as unknown as PointerEvent);
  component.startTabSwipe(event(10));component.moveTabSwipe(event(130));expect(component.indicatorTab).toBe(2);expect(target.setPointerCapture).toHaveBeenCalledWith(1);
  component.endTabSwipe(event(130));expect(component.dragTab).toBeNull();expect(navigate).toHaveBeenCalledOnceWith('/categories');
  component.selectTab(0,new MouseEvent('click'));expect(navigate).toHaveBeenCalledTimes(1);
  tick(401);component.selectTab(0,new MouseEvent('click'));expect(navigate).toHaveBeenCalledWith('/');
  navigate.calls.reset();component.startTabSwipe(event(10));component.moveTabSwipe(event(12,80));component.endTabSwipe(event(12,80));expect(navigate).not.toHaveBeenCalled();expect(component.dragTab).toBeNull();
  component.startTabSwipe(event(10));component.moveTabSwipe(event(100));component.cancelTabSwipe();expect(component.dragTab).toBeNull();expect(navigate).not.toHaveBeenCalled();f.destroy();
 }));
 it('clears previous query parameters when opening search and preserves basket navigation behavior',()=>{
  TestBed.configureTestingModule({imports:[BottomNavComponent],providers:[provideRouter([]),{provide:AccountService,useValue:{user:signal(null),ready:signal(true)}},
    {provide:StorefrontService,useValue:{categories:signal([]),loadCategories:()=>Promise.resolve()}}]});
  const navigate=spyOn(TestBed.inject(Router),'navigate').and.resolveTo(true);
  const url=spyOnProperty(TestBed.inject(Router),'url','get').and.returnValue('/shop?q=coca&search=1');
  const f=TestBed.createComponent(BottomNavComponent);f.detectChanges();f.nativeElement.querySelector('[aria-label="Search products"]').click();
  expect(navigate).toHaveBeenCalledOnceWith(['/shop'],{queryParams:{search:'1'}});
  expect(f.nativeElement.querySelector('button[type="submit"]')).toBeNull();
  const cart=TestBed.inject(CartService);cart.clearCart();cart.openDrawer();f.detectChanges();
  const nav=f.nativeElement.querySelector('nav');expect(nav.classList.contains('bottom-nav--hidden')).toBeTrue();expect(nav.hasAttribute('inert')).toBeTrue();expect(nav.getAttribute('aria-hidden')).toBe('true');
  expect(f.componentInstance.activeTab).toBe(3);cart.closeDrawer();url.and.returnValue('/');f.detectChanges();expect(nav.hasAttribute('inert')).toBeFalse();expect(f.componentInstance.activeTab).toBe(0);f.destroy();
 });
});
