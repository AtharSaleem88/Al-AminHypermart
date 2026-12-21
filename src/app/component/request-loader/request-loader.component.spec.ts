import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { RequestLoaderComponent } from './request-loader.component';
import { RequestLoadingService } from '../../services/request-loading.service';

describe('Blocking branded loader',()=>{
 it('opens a modal, prevents dismissal, blocks outside focus and restores scroll',()=>{
  const visible=signal(false);TestBed.configureTestingModule({imports:[RequestLoaderComponent],providers:[{provide:RequestLoadingService,useValue:{visible}}]});
  const fixture=TestBed.createComponent(RequestLoaderComponent);fixture.detectChanges();
  const original=document.body.style.overflow;const outside=document.createElement('button');document.body.appendChild(outside);
  visible.set(true);fixture.detectChanges();TestBed.flushEffects();
  const dialog:HTMLDialogElement=fixture.nativeElement.querySelector('dialog');
  expect(dialog.matches(':modal')).toBeTrue();expect(document.body.style.overflow).toBe('hidden');
  outside.focus();expect(document.activeElement).not.toBe(outside);
  const cancel=new Event('cancel',{cancelable:true});dialog.dispatchEvent(cancel);expect(cancel.defaultPrevented).toBeTrue();
  visible.set(false);fixture.detectChanges();TestBed.flushEffects();expect(dialog.open).toBeFalse();expect(document.body.style.overflow).toBe(original);
  fixture.destroy();outside.remove();
 });
});
