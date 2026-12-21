import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Injectable({providedIn:'root'})
export class RequestLoadingService {
  private readonly browser=isPlatformBrowser(inject(PLATFORM_ID));
  private readonly showing=signal(false);
  readonly visible=this.showing.asReadonly();
  private pending=0;
  private shownAt=0;
  private showTimer?:ReturnType<typeof setTimeout>;
  private hideTimer?:ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(()=>{clearTimeout(this.showTimer);clearTimeout(this.hideTimer);});
  }

  begin():()=>void {
    if(!this.browser)return ()=>{};
    ++this.pending;
    clearTimeout(this.hideTimer);
    if(!this.showing() && this.showTimer===undefined) {
      this.showTimer=setTimeout(()=>{
        this.showTimer=undefined;
        if(this.pending){this.shownAt=Date.now();this.showing.set(true);}
      },120);
    }
    let finished=false;
    return ()=>{
      if(finished)return;
      finished=true;
      if(--this.pending)return;
      clearTimeout(this.showTimer);this.showTimer=undefined;
      if(this.showing())this.hideTimer=setTimeout(()=>{
        if(!this.pending)this.showing.set(false);
      },Math.max(80,320-(Date.now()-this.shownAt)));
    };
  }
}
