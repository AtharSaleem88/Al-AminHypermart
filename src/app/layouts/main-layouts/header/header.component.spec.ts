import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HeaderComponent } from './header.component';
import { provideRouter, Router } from '@angular/router';
import { BottomNavComponent } from '../../../component/bottom-nav/bottom-nav.component';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [provideRouter([])]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('links matching products to their detail page and only suggests categories', () => {
    component.openSearchModal();
    component.searchTerm='milk';
    component.searchProducts=[{id:'real-product',name:'Fresh milk',category:'Dairy',price:'Rs. 290',image:''}];
    fixture.detectChanges();
    const result=fixture.nativeElement.querySelector('a[href="/shop/product/real-product"]');
    expect(result).not.toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Popular Suggestions:');
    expect(fixture.nativeElement.textContent).not.toContain('Browse Departments:');
    component.closeSearchModal();component.openSearchModal();
    expect(component.searchTerm).toBe('');expect(component.searchProducts).toEqual([]);
    component.closeSearchModal();
  });

  it('starts mobile search empty and preserves the submitted query before clearing', () => {
    const mobile=TestBed.createComponent(BottomNavComponent).componentInstance;
    const navigate=spyOn(TestBed.inject(Router),'navigate').and.resolveTo(true);
    mobile.searchQuery='previous search';mobile.openSearch();expect(mobile.searchQuery).toBe('');
    mobile.searchQuery='fresh milk';mobile.onSearchSubmit();
    expect(navigate).toHaveBeenCalledWith(['/shop'],{queryParams:{q:'fresh milk',search:'1'}});
    expect(mobile.searchQuery).toBe('');expect(mobile.isSearchModalOpen).toBeFalse();
  });

  it('keeps the drawer closed after checkout navigation and clears the basket alert', async () => {
    const cart = component.cartService;
    cart.openDrawer();
    cart.toast.set({ title: 'Milk', image: '', unitPrice: 290 });
    let finishNavigation!: (value: boolean) => void;
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.returnValue(
      new Promise<boolean>(resolve => { finishNavigation = resolve; })
    );
    const event = new MouseEvent('click', { cancelable: true });
    const checkout = component.proceedToCheckout(event);
    expect(event.defaultPrevented).toBeTrue();
    expect(cart.isDrawerOpen()).toBeFalse();
    expect(cart.toast()).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/checkout');
    // A pending interaction during routing must not leave the drawer open on arrival.
    cart.openDrawer();
    expect(cart.isDrawerOpen()).toBeFalse();
    await component.proceedToCheckout(new MouseEvent('click',{cancelable:true}));
    expect(navigate).toHaveBeenCalledTimes(1);
    finishNavigation(true);
    await checkout;
    expect(cart.isDrawerOpen()).toBeFalse();
    expect(document.body.classList.contains('overflow-hidden')).toBeFalse();
    expect(cart.checkoutInProgress()).toBeFalse();
  });
  it('uses a native button for checkout so it cannot trigger a second browser navigation',()=>{
    const cart=component.cartService;cart.clearCart();cart.addItem({id:'drawer-checkout-item',name:'Item',price:3700});cart.dismissToast();cart.openDrawer();fixture.detectChanges();
    const button=fixture.nativeElement.querySelector('.cart-checkout-button');
    expect(button.tagName).toBe('BUTTON');expect(button.getAttribute('type')).toBe('button');expect(button.hasAttribute('href')).toBeFalse();
    cart.closeDrawer();cart.clearCart();
  });
});
