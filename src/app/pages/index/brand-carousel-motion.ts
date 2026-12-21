export interface BrandCarouselApi {
  animateSlide:(target:number,complete?:()=>void)=>void;
  options:{speed:number;rtl?:boolean};
}

/** Gives this carousel a genuinely pausable animation rather than a queued CSS transition. */
export class BrandCarouselMotion {
  private animation?:Animation;
  private paused=false;
  private readonly original:BrandCarouselApi['animateSlide'];
  private readonly animate:BrandCarouselApi['animateSlide'];

  constructor(private readonly carousel:BrandCarouselApi,private readonly track:HTMLElement) {
    this.original=carousel.animateSlide;
    this.animate=(target,complete)=>{
      const start=getComputedStyle(track).transform;
      this.animation?.cancel();
      // Slick still owns layout, clone wrapping, arrows, and slide completion.
      // Only its timed CSS transition is replaced with a resumable browser animation.
      track.style.transition='none';
      const end=`translate3d(${Math.ceil(carousel.options.rtl?-target:target)}px,0,0)`;
      const animation=track.animate([{transform:start==='none'?'translate3d(0,0,0)':start},{transform:end}],{
        duration:window.matchMedia('(prefers-reduced-motion:reduce)').matches?0:carousel.options.speed,
        easing:'linear',fill:'forwards'
      });
      this.animation=animation;
      animation.onfinish=()=>{
        if(this.animation!==animation)return;
        track.style.transform=end;
        this.animation=undefined;
        animation.cancel();
        complete?.call(carousel);
      };
      if(this.paused)animation.pause();
    };
    carousel.animateSlide=this.animate;
  }

  setPaused(paused:boolean):void {
    this.paused=paused;
    if(paused)this.animation?.pause();
    else this.animation?.play();
  }

  destroy():void {
    this.animation?.cancel();this.animation=undefined;
    if(this.carousel.animateSlide===this.animate)this.carousel.animateSlide=this.original;
    this.track.style.removeProperty('transition');
  }
}
