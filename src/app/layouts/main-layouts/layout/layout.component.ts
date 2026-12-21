import { ShippingComponent } from '../../../component/shipping/shipping.component';
import { Component, DestroyRef, computed, inject, HostListener, signal, afterNextRender } from '@angular/core';
import { CartService } from '../../../services/cart.service';
import { HeaderComponent } from '../header/header.component';
import { FooterComponent } from '../footer/footer.component';
import { BottomNavComponent } from '../../../component/bottom-nav/bottom-nav.component';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { AccountService } from '../../../services/account.service';
import { NavigationContextService } from '../../../services/navigation-context.service';
@Component({ selector: 'app-layout', standalone: true, imports: [RouterOutlet, RouterLink, HeaderComponent, FooterComponent, BottomNavComponent, ShippingComponent], templateUrl: './layout.component.html', styleUrl: './layout.component.scss' })
export class LayoutComponent {
  private readonly navigationContext=inject(NavigationContextService);
  readonly mobileScrolled = signal(false);
  constructor() {
    const cart=inject(CartService);
    cart.setMobileBasketOpener(()=>{
      if(this.router.url.split('?')[0]==='/basket')return;
      void this.router.navigate(['/basket'],{state:{basketReturnTo:this.navigationContext.safeDestination(this.router.url)??'/'}});
    });
    inject(DestroyRef).onDestroy(()=>cart.setMobileBasketOpener(undefined));
    afterNextRender(() => this.updateScrollState());
  }
  @HostListener('window:scroll')
  updateScrollState(): void {
    if (window.scrollY > 48) this.mobileScrolled.set(true);
    else if (window.scrollY < 12) this.mobileScrolled.set(false);
  }
  private readonly router = inject(Router);
  private readonly account = inject(AccountService);
  private readonly url = toSignal(this.router.events.pipe(filter(event => event instanceof NavigationEnd), map(event => event.urlAfterRedirects.split('?')[0])), { initialValue: this.router.url.split('?')[0] });
  readonly authScreen = computed(() => ['/login', '/create-account', '/register', '/forgot-password', '/reset-password'].includes(this.url()) || ((this.url() === '/account' || this.url().startsWith('/account/')) && !this.account.user()));
  readonly basketScreen=computed(()=>this.url()==='/basket');
}

