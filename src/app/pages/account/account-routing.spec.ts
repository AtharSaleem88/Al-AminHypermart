import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { AccountComponent } from './account.component';
import { AccountService } from '../../services/account.service';
import { OrderService } from '../../services/order.service';

describe('Account default order history',()=>{
 it('opens history first and places the item disclosure before Reorder',async()=>{
  const accountRoutes=routes[0].children!.filter(route=>['account','account/orders','account/details'].includes(route.path??''));
  TestBed.configureTestingModule({providers:[provideRouter(accountRoutes)]});
  const account=TestBed.inject(AccountService);account.ready.set(true);account.user.set({id:'history-test',name:'Shopper',email:'shopper@example.test',phone:'03001234567',address:'',city:''});
  const orders=TestBed.inject(OrderService);spyOn(orders,'loadHistory').and.resolveTo();spyOn(orders,'accountHistory').and.returnValue([{id:'order-test',orderNo:'AL-TEST',createdAt:new Date().toISOString(),total:3700,paymentMethod:'CashOnDelivery',items:[]}]);
  const h=await RouterTestingHarness.create();const component=await h.navigateByUrl('/account',AccountComponent);await h.fixture.whenStable();h.detectChanges();
  expect(TestBed.inject(Router).url).toBe('/account/orders');expect(component.view()).toBe('orders');
  const card=h.routeNativeElement!.querySelector('.order-card')!;const summary=card.querySelector('summary')!;const reorder=card.querySelector('.reorder-button')!;
  expect(summary.compareDocumentPosition(reorder)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();expect(reorder.parentElement!.classList.contains('order-card__footer')).toBeTrue();
 });
});
