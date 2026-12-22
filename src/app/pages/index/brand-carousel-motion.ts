export interface BrandCarouselApi {
  animateSlide:(target:number,complete?:()=>void)=>void;
  options:{speed:number;rtl?:boolean};
  animating?:boolean;
  interrupted?:boolean;
  currentSlide?:number;
  $slideTrack?:ArrayLike<HTMLElement>;
  getLeft?:(index:number)=>number;
  slideHandler?:(index:number)=>void;
}

const SWIPE_SETTLE_MS=400;

/** Gives this carousel a genuinely pausable animation rather than a queued CSS transition. */
export class BrandCarouselMotion {
  private animation?:Animation;
  private paused=false;
  private target=0;
  private held=false;
  private settling=false;
  private originalGetLeft?:(index:number)=>number;
  private readonly root:HTMLElement;
  private readonly original:BrandCarouselApi['animateSlide'];
  private readonly animate:BrandCarouselApi['animateSlide'];

  constructor(private readonly carousel:BrandCarouselApi,private readonly initialTrack:HTMLElement) {
    this.original=carousel.animateSlide;
    this.animate=(target,complete)=>{
      const track=this.track;
      const start=getComputedStyle(track).transform;
      this.animation?.cancel();
      this.target=target;
      // Slick still owns layout, clone wrapping, arrows, and slide completion.
      // Only its timed CSS transition is replaced with a resumable browser animation.
      track.style.transition='none';
      const end=`translate3d(${Math.ceil(carousel.options.rtl?-target:target)}px,0,0)`;
      const animation=track.animate([{transform:start==='none'?'translate3d(0,0,0)':start},{transform:end}],{
        duration:window.matchMedia('(prefers-reduced-motion:reduce)').matches?0:this.settling?SWIPE_SETTLE_MS:carousel.options.speed,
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
    // Capture runs before Slick's own touch handlers; the bubbling listeners run after them.
    this.root=initialTrack.closest<HTMLElement>('.slick-slider')??initialTrack;
    this.root.addEventListener('touchstart',this.hold,{capture:true,passive:true});
    for(const type of ['touchend','touchcancel'] as const){
      this.root.addEventListener(type,this.beforeRelease,{capture:true,passive:true});
      this.root.addEventListener(type,this.release,{passive:true});
    }
  }

  /** Slick builds a new track whenever a breakpoint is crossed, for example when a phone is rotated. */
  private get track():HTMLElement {return this.carousel.$slideTrack?.[0]??this.initialTrack;}

  /** Stops the row under the finger. Slick ignores swipes while it believes it is still animating. */
  private readonly hold=():void=>{
    if(this.held)return;
    this.held=true;
    const {carousel,track}=this;
    if(!this.animation||!carousel.getLeft)return;
    const position=new DOMMatrix(getComputedStyle(track).transform).m41;
    // After wrapping past the last card the animation runs over the clones, a full loop away from currentSlide.
    const frozen=position-(this.target-carousel.getLeft(carousel.currentSlide??0));
    this.animation.cancel();this.animation=undefined;
    track.style.transform=`translate3d(${frozen}px,0,0)`;
    carousel.animating=false;
    this.originalGetLeft=carousel.getLeft;
    carousel.getLeft=()=>frozen;
  };

  private readonly beforeRelease=():void=>{this.restoreGetLeft();this.settling=true;};

  private readonly release=():void=>{
    this.settling=false;
    if(!this.held)return;
    this.held=false;
    // Slick leaves itself interrupted when a touch turns into a page scroll, which stopped the row for good.
    this.carousel.interrupted=false;
    if(!this.carousel.animating)this.carousel.slideHandler?.(this.carousel.currentSlide??0);
  };

  private restoreGetLeft():void {
    if(this.originalGetLeft)this.carousel.getLeft=this.originalGetLeft;
    this.originalGetLeft=undefined;
  }

  setPaused(paused:boolean):void {
    this.paused=paused;
    if(paused)this.animation?.pause();
    else this.animation?.play();
  }

  destroy():void {
    this.root.removeEventListener('touchstart',this.hold,{capture:true});
    for(const type of ['touchend','touchcancel'] as const){
      this.root.removeEventListener(type,this.beforeRelease,{capture:true});
      this.root.removeEventListener(type,this.release);
    }
    this.restoreGetLeft();
    this.animation?.cancel();this.animation=undefined;
    if(this.carousel.animateSlide===this.animate)this.carousel.animateSlide=this.original;
    this.track.style.removeProperty('transition');
  }
}
