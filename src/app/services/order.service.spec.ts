import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AccountService } from './account.service';
import { OrderService } from './order.service';
describe('Real checkout requests',()=>{
 it('binds a guest grant to verified email and phone and sends only IDs and quantities',async()=>{
  const account={user:signal<any>(null),authenticatedRequest:jasmine.createSpy('request')};
  TestBed.configureTestingModule({providers:[{provide:AccountService,useValue:account}]});const service=TestBed.inject(OrderService);
  account.authenticatedRequest.and.resolveTo({token:'verified-grant',expiresAt:new Date(Date.now()+60000).toISOString()});await service.verifyGuest('guest@example.test','03001234567','123456');
  expect(service.isGuestVerified('guest@example.test','03001234567')).toBeTrue();expect(service.isGuestVerified('other@example.test','03001234567')).toBeFalse();expect(service.isGuestVerified('guest@example.test','03000000000')).toBeFalse();
  account.authenticatedRequest.and.resolveTo({items:[],total:0});await service.review({email:'guest@example.test',phone:'03001234567',address:'Road',notes:''},[{id:'live',name:'Item',quantity:2,unitPrice:1,image:'',category:''}],'key');
  const body=account.authenticatedRequest.calls.mostRecent().args[1];expect(body.guestToken).toBe('verified-grant');expect(body.items).toEqual([{id:'live',quantity:2}]);expect(body.items[0].unitPrice).toBeUndefined();
 });
 it('coalesces history requests, exposes loading/errors and retries without a false empty state',async()=>{
  const account={user:signal<any>({id:'owner'}),authenticatedRequest:jasmine.createSpy('request')};
  TestBed.configureTestingModule({providers:[{provide:AccountService,useValue:account}]});const service=TestBed.inject(OrderService);
  let resolve!:(rows:any[])=>void;account.authenticatedRequest.and.returnValue(new Promise(r=>resolve=r));
  const first=service.loadHistory();const second=service.loadHistory();expect(first).toBe(second);expect(service.historyLoading()).toBeTrue();expect(account.authenticatedRequest).toHaveBeenCalledTimes(1);
  resolve([{id:'order',items:[],total:3000}]);await first;expect(service.accountHistory().length).toBe(1);expect(service.historyLoading()).toBeFalse();
  account.authenticatedRequest.and.rejectWith(new Error('Offline'));await service.loadHistory(true);expect(service.historyError()).toBe('Offline');expect(service.accountHistory().length).toBe(1);
  account.authenticatedRequest.and.resolveTo([]);await service.loadHistory(true);expect(service.historyError()).toBe('');expect(service.accountHistory()).toEqual([]);
 });
 it('does not expose an earlier customer history when the account changes during loading',async()=>{
  const user=signal<any>({id:'first'});let resolve!:(rows:any[])=>void;const account={user,authenticatedRequest:()=>new Promise<any[]>(r=>resolve=r)};
  TestBed.configureTestingModule({providers:[{provide:AccountService,useValue:account}]});const service=TestBed.inject(OrderService);
  const pending=service.loadHistory();user.set({id:'second'});resolve([{id:'private-order',items:[],total:3000}]);await pending;expect(service.accountHistory()).toEqual([]);
 });});
