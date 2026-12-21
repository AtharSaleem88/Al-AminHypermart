import { Component, DestroyRef, ElementRef, PLATFORM_ID, effect, inject, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RequestLoadingService } from '../../services/request-loading.service';

@Component({
  selector:'app-request-loader',standalone:true,
  template:`<dialog #loaderDialog class="request-loader-modal" aria-label="Loading. Please wait." tabindex="-1" (cancel)="$event.preventDefault()">
    <div class="request-loader" role="status" aria-live="polite" aria-atomic="true">
      <span class="request-loader__smile" aria-hidden="true"><img src="assets/images/logo/brand-smile-clean.svg" alt="" /></span>
      <span class="request-loader__copy"><strong>Life. Stocked.</strong><span>Loading<span class="request-loader__dots" aria-hidden="true">…</span></span></span>
      <span class="request-loader__track" aria-hidden="true"></span>
    </div>
  </dialog>`,
  styleUrl:'./request-loader.component.scss'
})
export class RequestLoaderComponent {
  readonly loading=inject(RequestLoadingService);
  private readonly dialog=viewChild<ElementRef<HTMLDialogElement>>('loaderDialog');
  private previousOverflow:string|null=null;
  constructor() {
    if(!isPlatformBrowser(inject(PLATFORM_ID)))return;
    effect(()=>{
      const dialog=this.dialog()?.nativeElement;if(!dialog)return;
      if(this.loading.visible()&&!dialog.open){this.previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.showModal();}
      else if(!this.loading.visible()&&dialog.open){dialog.close();this.restoreScroll();document.getElementById('confirmation-title')?.focus();}
    });
    inject(DestroyRef).onDestroy(()=>{this.dialog()?.nativeElement.close();this.restoreScroll();});
  }
  private restoreScroll():void {if(this.previousOverflow!==null){document.body.style.overflow=this.previousOverflow;this.previousOverflow=null;}}
}
