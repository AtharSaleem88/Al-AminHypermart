import { Injectable, DestroyRef, inject, signal } from '@angular/core';
import { ViewportScroller } from '@angular/common';
import { NavigationEnd, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CartService } from './cart.service';

@Injectable({providedIn:'root'})
export class NavigationContextService {
  private router=inject(Router);
  private cart=inject(CartService);
  private viewport=inject(ViewportScroller);
  readonly previousPage=signal('/');
  readonly shoppingPage=signal('/');
  private returning?:Promise<boolean>;
  constructor() {
    const initial=this.safeDestination(this.router.url);if(initial){this.previousPage.set(initial);this.rememberShoppingPage(initial);}
    this.router.events.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(event=>{
      if(event instanceof NavigationEnd){
        this.cart.closeDrawer();
        const destination=this.safeDestination(event.urlAfterRedirects);
        if(destination){this.previousPage.set(destination);this.rememberShoppingPage(destination);}
      }
    });
  }
  safeDestination(value:string|null|undefined):string|null {
    if(!value || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001f]/.test(value))return null;
    const path=value.split(/[?#]/)[0];
    if(['/login','/create-account','/register','/forgot-password','/reset-password'].includes(path))return null;
    return value.split('#')[0];
  }
  private rememberShoppingPage(destination:string):void {
    const path=destination.split('?')[0];
    if(!['/checkout','/basket','/cart'].includes(path) && !path.startsWith('/account'))this.shoppingPage.set(destination);
  }
  returnAfterLogin(destination:string,openBasket=false):Promise<boolean> {
    if(this.returning)return this.returning;
    const target=this.safeDestination(destination) ?? '/';
    this.cart.closeDrawer();this.cart.dismissToast();
    this.returning=this.router.navigateByUrl(target).then(result=>{
      this.cart.closeDrawer();this.viewport.scrollToPosition([0,0]);
      if(result && openBasket && target.split('?')[0]!=='/checkout')this.cart.openDrawer();
      return result;
    }).finally(()=>this.returning=undefined);
    return this.returning;
  }
}
