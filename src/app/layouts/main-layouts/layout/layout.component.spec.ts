import { Component, NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterLink, RouterOutlet, provideRouter } from '@angular/router';
import { LayoutComponent } from './layout.component';
import { AccountService } from '../../../services/account.service';
@Component({ template: '' }) class EmptyPage {}
describe('Authentication page chrome', () => {
  it('retains mobile navigation on search, basket and authentication screens', async () => {
    TestBed.configureTestingModule({imports:[LayoutComponent],providers:[provideRouter([
      {path:'login',component:EmptyPage},{path:'create-account',component:EmptyPage},
      {path:'forgot-password',component:EmptyPage},{path:'shop',component:EmptyPage},
      {path:'basket',component:EmptyPage},{path:'',component:EmptyPage}
    ])]});
    TestBed.overrideComponent(LayoutComponent,{set:{imports:[RouterOutlet,RouterLink],schemas:[NO_ERRORS_SCHEMA]}});
    const fixture=TestBed.createComponent(LayoutComponent);fixture.detectChanges();
    for(const path of ['/shop?search=1','/basket','/login','/create-account','/forgot-password']) {
      await TestBed.inject(Router).navigateByUrl(path);fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('app-bottom-nav')).withContext(path).not.toBeNull();
      if(path==='/basket') {
        expect(fixture.nativeElement.querySelector('app-header')).not.toBeNull();
        expect(fixture.nativeElement.querySelector('.mobile-brand-slot')).not.toBeNull();
      }
    }
    fixture.destroy();
  });
  it('hides shopping chrome on auth routes and signed-out account routes, then restores it for shopping and signed-in settings', async () => {
    TestBed.configureTestingModule({ imports: [LayoutComponent], providers: [provideRouter([{ path: 'login', component: EmptyPage }, { path: 'create-account', component: EmptyPage }, { path: 'account/details', component: EmptyPage }, { path: 'account-deletion', component: EmptyPage }, { path: '', component: EmptyPage }])] });
    TestBed.overrideComponent(LayoutComponent, { set: { template: '', imports: [] } });
    const fixture = TestBed.createComponent(LayoutComponent); fixture.detectChanges();
    const router = TestBed.inject(Router), account = TestBed.inject(AccountService); account.user.set(null);
    await router.navigateByUrl('/login'); expect(fixture.componentInstance.authScreen()).toBeTrue();
    await router.navigateByUrl('/create-account'); expect(fixture.componentInstance.authScreen()).toBeTrue();
    await router.navigateByUrl('/account-deletion'); expect(fixture.componentInstance.authScreen()).toBeFalse();
    await router.navigateByUrl('/account/details'); expect(fixture.componentInstance.authScreen()).toBeTrue();
    account.user.set({ id: 'test', name: 'Test', email: 'test@example.test', phone: '', city: '', address: '' });
    expect(fixture.componentInstance.authScreen()).toBeFalse();
    await router.navigateByUrl('/'); expect(fixture.componentInstance.authScreen()).toBeFalse();
    fixture.destroy();
  });
});
