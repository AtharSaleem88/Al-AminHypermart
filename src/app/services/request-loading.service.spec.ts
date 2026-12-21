import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { RequestLoadingService } from './request-loading.service';

describe('Branded request loading',()=>{
  it('does not flash for fast responses',fakeAsync(()=>{
    const loading=TestBed.inject(RequestLoadingService);const finish=loading.begin();
    tick(100);finish();tick(500);expect(loading.visible()).toBeFalse();
  }));
  it('stays visible until concurrent requests finish and accepts completion only once',fakeAsync(()=>{
    const loading=TestBed.inject(RequestLoadingService);const first=loading.begin();const second=loading.begin();
    tick(120);expect(loading.visible()).toBeTrue();first();first();tick(400);expect(loading.visible()).toBeTrue();
    second();tick(80);expect(loading.visible()).toBeFalse();
  }));
  it('keeps a continuous indicator across chained requests without flickering',fakeAsync(()=>{
    const loading=TestBed.inject(RequestLoadingService);const first=loading.begin();tick(120);first();
    tick(60);const next=loading.begin();tick(300);expect(loading.visible()).toBeTrue();next();tick(80);expect(loading.visible()).toBeFalse();
  }));
});
