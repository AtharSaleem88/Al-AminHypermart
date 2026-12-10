import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HeaderComponent } from './header.component';
import { provideRouter, Router } from '@angular/router';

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
    finishNavigation(true);
    await checkout;
    expect(cart.isDrawerOpen()).toBeFalse();
    expect(document.body.classList.contains('overflow-hidden')).toBeFalse();
  });
});
