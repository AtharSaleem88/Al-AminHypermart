import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { BottomNavComponent } from './bottom-nav.component';
import { AccountService } from '../../services/account.service';
import { StorefrontService } from '../../services/storefront.service';
import { CartService } from '../../services/cart.service';

describe('Mobile product search',()=>{
 it('opens product results automatically after typing and cancels pending searches on close',fakeAsync(()=>{
  TestBed.configureTestingModule({imports:[BottomNavComponent],providers:[provideRouter([]),{provide:AccountService,useValue:{user:signal(null),ready:signal(true)}},
    {provide:StorefrontService,useValue:{categories:signal([]),loadCategories:()=>Promise.resolve()}}]});
  const navigate=spyOn(TestBed.inject(Router),'navigate').and.resolveTo(true);
  const f=TestBed.createComponent(BottomNavComponent);f.componentInstance.openSearch();f.detectChanges();tick();
  expect(f.nativeElement.querySelector('button[type="submit"]')).toBeNull();
  const input=f.nativeElement.querySelector('.mobile-search-input input') as HTMLInputElement;
  input.value='coca';input.dispatchEvent(new Event('input',{bubbles:true}));f.detectChanges();tick(449);expect(navigate).not.toHaveBeenCalled();
  tick(1);expect(navigate).toHaveBeenCalledWith(['/shop'],{queryParams:{q:'coca',search:'1'}});expect(f.componentInstance.isSearchModalOpen).toBeFalse();expect(f.componentInstance.searchQuery).toBe('');
  f.componentInstance.openSearch();f.componentInstance.searchChanged('cancelled');f.componentInstance.closeSearch();tick(500);expect(navigate).toHaveBeenCalledTimes(1);
  const cart=TestBed.inject(CartService);cart.clearCart();cart.openDrawer();f.detectChanges();
  const nav=f.nativeElement.querySelector('nav');expect(nav.classList.contains('bottom-nav--hidden')).toBeTrue();expect(nav.hasAttribute('inert')).toBeTrue();expect(nav.getAttribute('aria-hidden')).toBe('true');
  expect(f.componentInstance.activeTab).toBe(3);cart.closeDrawer();f.detectChanges();expect(nav.hasAttribute('inert')).toBeFalse();expect(f.componentInstance.activeTab).toBe(0);f.destroy();
 }));
});
