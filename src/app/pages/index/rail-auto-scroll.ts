/** Time a card stays before the row moves on, and the rest it gets after the customer touched it. */
const STEP_MS=3500;
const RESUME_MS=4000;
const FADE_MS=220;

/**
 * Moves a native scroll rail one card at a time on mobile and tablet, and starts again after the last card.
 * The rail is looked up on every step, so products that arrive late or after a retry just work.
 */
export class RailAutoScroll {
  private readonly mobile=window.matchMedia('(max-width:991.98px)');
  private readonly reduced=window.matchMedia('(prefers-reduced-motion:reduce)');
  private readonly observer:IntersectionObserver;
  private timer?:ReturnType<typeof setTimeout>;
  private fade?:Animation;
  private onScreen=false;
  private touching=false;

  constructor(private readonly section:HTMLElement) {
    this.observer=new IntersectionObserver(entries=>{this.onScreen=entries[entries.length-1].isIntersecting;this.restart();});
    this.observer.observe(section);
    this.mobile.addEventListener('change',this.restart);
    this.reduced.addEventListener('change',this.restart);
    document.addEventListener('visibilitychange',this.restart);
    section.addEventListener('touchstart',this.hold,{passive:true});
    for(const type of ['touchend','touchcancel'])section.addEventListener(type,this.release,{passive:true});
    for(const type of ['pointerdown','click','wheel','keydown'])section.addEventListener(type,this.rest,{passive:true});
  }

  destroy():void {
    clearTimeout(this.timer);
    this.fade?.cancel();
    this.observer.disconnect();
    this.mobile.removeEventListener('change',this.restart);
    this.reduced.removeEventListener('change',this.restart);
    document.removeEventListener('visibilitychange',this.restart);
    this.section.removeEventListener('touchstart',this.hold);
    for(const type of ['touchend','touchcancel'])this.section.removeEventListener(type,this.release);
    for(const type of ['pointerdown','click','wheel','keydown'])this.section.removeEventListener(type,this.rest);
  }

  private readonly hold=():void=>{this.touching=true;clearTimeout(this.timer);};
  private readonly release=():void=>{this.touching=false;this.rest();};
  private readonly rest=():void=>this.schedule(RESUME_MS);
  private readonly restart=():void=>this.schedule(STEP_MS);

  private schedule(delay:number):void {
    clearTimeout(this.timer);
    if(!this.mobile.matches || this.reduced.matches || !this.onScreen || document.hidden || this.touching)return;
    this.timer=setTimeout(()=>{this.step();this.schedule(STEP_MS);},delay);
  }

  private step():void {
    const rail=this.section.querySelector<HTMLElement>('.landing-product-rail:not(.collection-skeletons)');
    if(!rail || rail.scrollWidth<=rail.clientWidth+2 || !this.inView(rail) || this.busy(rail))return;
    if(rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2) {this.startAgain(rail);return;}
    const [first,second]=Array.from(rail.children) as HTMLElement[];
    const width=second.offsetLeft-first.offsetLeft;
    // Only the rail scrolls; scrollIntoView could move the page as well.
    rail.scrollTo({left:(Math.round(rail.scrollLeft/width)+1)*width,behavior:'smooth'});
  }

  /** A short fade instead of rushing back past every card. */
  private startAgain(rail:HTMLElement):void {
    this.fade?.cancel();
    const fade=this.fade=rail.animate([{opacity:1},{opacity:0}],{duration:FADE_MS,fill:'forwards'});
    fade.onfinish=()=>{
      // A touch during the fade keeps the customer where they are.
      if(!this.touching)rail.scrollTo({left:0,behavior:'instant'});
      this.fade=rail.animate([{opacity:0},{opacity:1}],{duration:FADE_MS});
      fade.cancel();
    };
  }

  private inView(rail:HTMLElement):boolean {
    const {top,height}=rail.getBoundingClientRect();
    const middle=top+height/2;
    return middle>0 && middle<window.innerHeight;
  }

  private busy(rail:HTMLElement):boolean {
    const focused=document.activeElement;
    return (!!focused && rail.contains(focused) && focused.matches(':focus-visible'))
      || !!document.querySelector('dialog[open],.offcanvas.show,.modal.show') || getComputedStyle(document.body).overflowY==='hidden';
  }
}
