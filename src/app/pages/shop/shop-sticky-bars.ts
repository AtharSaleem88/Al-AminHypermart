/**
 * Keeps the shop's controls in view while products scroll: on desktop the department row and filter panel,
 * on mobile the department row and, right below it, the Filters and search bar. The mobile rows keep their size
 * and stick through CSS; this class only gives them their offsets.
 *
 * On desktop the full department row scrolls away under the site header. Once only a compact row's height of it is left,
 * it is pinned in its compact form and a spacer takes up the difference, so the page never changes height.
 */
/** Below this height, such as a phone on its side, the mobile department row scrolls away to leave room for products. */
const LOW_SCREEN=450;
/** A visible area this much shorter than the window means the on-screen keyboard is open. */
const KEYBOARD=150;

export class ShopStickyBars {
  private readonly resize:ResizeObserver;
  private fullHeight=0;
  private pinnedTop=0;
  private width=0;
  private rowPinned=false;

  constructor(private readonly page:HTMLElement) {
    window.addEventListener('scroll',this.update,{passive:true});
    window.addEventListener('resize',this.onResize,{passive:true});
    // Scrolling the department rail itself does not bubble, so listen on the way down.
    page.addEventListener('scroll',this.updateEdges,{passive:true,capture:true});
    window.visualViewport?.addEventListener('resize',this.update);
    this.resize=new ResizeObserver(this.onSiteBarChange);
    for(const bar of document.querySelectorAll('app-header .header, .mobile-brand'))this.resize.observe(bar);
    this.onSiteBarChange();
  }

  destroy():void {
    window.removeEventListener('scroll',this.update);
    window.removeEventListener('resize',this.onResize);
    this.page.removeEventListener('scroll',this.updateEdges,{capture:true});
    window.visualViewport?.removeEventListener('resize',this.update);
    this.resize.disconnect();
  }

  private readonly onSiteBarChange=():void=>{
    this.pinnedTop=this.siteBarHeight();
    this.page.style.setProperty('--shop-sticky-top',`${this.pinnedTop}px`);
    this.update();
  };

  /** Row sizes depend on the width, so start again from the full row. */
  private readonly onResize=():void=>{
    if(window.innerWidth!==this.width) {
      this.width=window.innerWidth;
      const row=this.row;
      if(row?.classList.contains('is-stuck'))this.setStuck(row,false);
    }
    this.onSiteBarChange();
  };

  readonly update=():void=>{
    const row=this.row;
    const start=this.page.querySelector('.department-start');
    if(!row || !start)return;
    const stuck=row.classList.contains('is-stuck');
    if(!stuck)this.fullHeight=row.offsetHeight;
    const compact=parseFloat(getComputedStyle(this.page).getPropertyValue('--department-row')) || 0;
    if(!compact) {this.updateMobileRow(row,start);return;}
    const shouldStick=this.fullHeight>compact && start.getBoundingClientRect().top+this.fullHeight-compact<=this.pinnedTop;
    if(shouldStick!==stuck)this.setStuck(row,shouldStick);
    else if(stuck)this.updateEdges();
  };

  /** Tells the compact row whether it needs its arrows, and on which sides more departments follow. */
  private readonly updateEdges=():void=>{
    const row=this.row;
    const rail=row?.querySelector<HTMLElement>('.department-rail');
    if(!row?.classList.contains('is-stuck') || !rail)return;
    // Measured against the whole row, so showing the arrows cannot change the answer.
    row.classList.toggle('is-overflowing',rail.scrollWidth>row.clientWidth);
    row.classList.toggle('at-start',rail.scrollLeft<=1);
    row.classList.toggle('at-end',rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-1);
  };

  /** The Filters and search bar sticks below the department row, so it needs the height of that row. */
  private updateMobileRow(row:HTMLElement,start:Element):void {
    const view=window.visualViewport;
    const visible=view?view.height*view.scale:window.innerHeight;
    const low=visible<=LOW_SCREEN || window.innerHeight-visible>KEYBOARD;
    this.page.classList.toggle('is-low-screen',low);
    this.page.style.setProperty('--department-height',`${low?0:row.getBoundingClientRect().height}px`);
    const pinned=!low && start.getBoundingClientRect().top<=this.pinnedTop;
    if(pinned && !this.rowPinned)this.showActive(row);
    this.rowPinned=pinned;
  }

  /**
   * How far the start of the list has scrolled past the controls that stick beside or above it: the Filters and search bar
   * on mobile, the filter panel on desktop. Null where nothing sticks.
   */
  private listOffset():number|null {
    const pairs:[string,string][]=[['.catalog-toolbar','.toolbar-start'],['.desktop-filter-sidebar .shop-filters','.shop-results']];
    for(const [stuck,start] of pairs) {
      const bar=this.page.querySelector<HTMLElement>(stuck);
      const list=this.page.querySelector(start);
      if(!bar?.offsetParent || !list)continue;
      const style=getComputedStyle(bar);
      if(style.position==='sticky')return list.getBoundingClientRect().top-parseFloat(style.top);
    }
    return null;
  }

  /** Also true at the start of the list, so typing on in the search does not leave it. The margin covers the shrinking logo bar. */
  get listPassed():boolean {const offset=this.listOffset();return offset!==null && offset<=32;}

  /** Brings the start of the list back to just below the stuck controls. */
  scrollToListStart(newDepartment=false):void {
    this.update();
    const row=this.row;
    if(row && newDepartment)this.showActive(row);
    const offset=this.listOffset();
    if(offset!==null)window.scrollTo({top:window.scrollY+offset,behavior:'instant'});
  }

  private get row():HTMLElement|null {return this.page.querySelector<HTMLElement>('.department-browser');}

  private setStuck(row:HTMLElement,stuck:boolean):void {
    row.classList.toggle('is-stuck',stuck);
    const spacer=this.page.querySelector<HTMLElement>('.department-spacer');
    if(spacer)spacer.style.height=stuck?`${this.fullHeight-row.offsetHeight}px`:'';
    this.updateEdges();
    this.showActive(row);
  }

  private showActive(row:HTMLElement):void {
    const rail=row.querySelector<HTMLElement>('.department-rail');
    const active=rail?.querySelector<HTMLElement>('.department.is-active');
    if(!rail || !active)return;
    const offset=active.getBoundingClientRect().left-rail.getBoundingClientRect().left;
    rail.scrollLeft+=offset-(rail.clientWidth-active.offsetWidth)/2;
    this.updateEdges();
  }

  /** Height of the part of the site header that stays pinned: the announcement strip scrolls away. */
  private siteBarHeight():number {
    const header=document.querySelector<HTMLElement>('app-header .header');
    if(header?.offsetHeight) {
      const announcement=parseFloat(getComputedStyle(header).getPropertyValue('--announcement-height')) || 0;
      return Math.round(header.offsetHeight-announcement);
    }
    return document.querySelector<HTMLElement>('.mobile-brand')?.offsetHeight ?? 0;
  }
}
