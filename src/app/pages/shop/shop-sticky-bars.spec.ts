import { ShopStickyBars } from './shop-sticky-bars';
describe('Shop sticky bars',()=>{
 let page:HTMLElement;let bars:ShopStickyBars;let startTop=0;
 beforeEach(()=>{
  page=document.createElement('section');page.style.setProperty('--department-row','68px');
  page.innerHTML='<style>.department-browser{height:190px}.department-browser.is-stuck{height:68px}</style><div class="department-start"></div><div class="department-browser"><div class="department-rail"><button class="department is-active"></button></div></div><div class="department-spacer"></div><div class="toolbar-start"></div><div class="catalog-toolbar"></div><p>Products</p>';
  document.body.append(page);startTop=200;
  spyOn(page.querySelector('.department-start')!,'getBoundingClientRect').and.callFake(()=>({top:startTop} as DOMRect));
  bars=new ShopStickyBars(page);
 });
 afterEach(()=>{bars.destroy();page.remove();});
 const row=()=>page.querySelector('.department-browser')!;
 const scroll=(top:number)=>{startTop=top;window.dispatchEvent(new Event('scroll'));};
 it('pins the compact department row without changing the page height',()=>{
  const height=page.offsetHeight;expect(row().classList).not.toContain('is-stuck');
  scroll(-121);expect(row().classList).not.toContain('is-stuck');
  scroll(-122);expect(row().classList).toContain('is-stuck');expect(page.offsetHeight).toBe(height);
  scroll(-121);expect(row().classList).not.toContain('is-stuck');expect(page.offsetHeight).toBe(height);
 });
 it('shows arrows only when the compact row overflows, and marks the ends of the list',()=>{
  const rail=page.querySelector<HTMLElement>('.department-rail')!;const active=rail.querySelector<HTMLElement>('.department')!;
  page.style.width='600px';rail.style.cssText='display:flex;overflow-x:auto';active.style.cssText='flex:0 0 200px';
  scroll(-500);expect(row().classList).not.toContain('is-overflowing');expect(row().classList).toContain('at-start');expect(row().classList).toContain('at-end');
  const before=active.cloneNode() as HTMLElement;before.classList.remove('is-active');before.style.cssText='flex:0 0 900px';const after=before.cloneNode() as HTMLElement;rail.prepend(before);rail.append(after);
  scroll(200);scroll(-500);
  expect(row().classList).toContain('is-overflowing');expect(row().classList).not.toContain('at-start');expect(row().classList).not.toContain('at-end');
  const box=active.getBoundingClientRect();const frame=rail.getBoundingClientRect();expect(box.left).toBeGreaterThanOrEqual(frame.left);expect(box.right).toBeLessThanOrEqual(frame.right);
  rail.scrollLeft=9999;rail.dispatchEvent(new Event('scroll'));expect(row().classList).toContain('at-end');expect(row().classList).not.toContain('at-start');
 });
 it('stops following the page after it is destroyed',()=>{bars.destroy();scroll(-500);expect(row().classList).not.toContain('is-stuck');});
 it('keeps the full department row on mobile and gives its height to the bar below it',()=>{
  page.style.setProperty('--department-row','0px');
  const view=spyOnProperty(window.visualViewport!,'height').and.returnValue(window.innerHeight);
  const inner=spyOnProperty(window,'innerHeight').and.returnValue(640);view.and.returnValue(640);
  scroll(-500);expect(row().classList).not.toContain('is-stuck');
  expect(page.style.getPropertyValue('--department-height')).toBe('190px');expect(page.classList).not.toContain('is-low-screen');
  view.and.returnValue(480);window.visualViewport!.dispatchEvent(new Event('resize'));
  expect(page.classList).toContain('is-low-screen');expect(page.style.getPropertyValue('--department-height')).toBe('0px');
  view.and.returnValue(640);scroll(-500);expect(page.classList).not.toContain('is-low-screen');
  inner.and.returnValue(360);view.and.returnValue(360);scroll(-500);expect(page.classList).toContain('is-low-screen');
 });
 it('returns to the start of the list only where the Filters and search bar sticks',()=>{
  const scrollTo=spyOn(window,'scrollTo') as jasmine.Spy;const bar=page.querySelector<HTMLElement>('.catalog-toolbar')!;let listTop=-300;
  spyOn(page.querySelector('.toolbar-start')!,'getBoundingClientRect').and.callFake(()=>({top:listTop} as DOMRect));
  expect(bars.listPassed).toBeFalse();bars.scrollToListStart();expect(scrollTo).not.toHaveBeenCalled();
  bar.style.cssText='position:sticky;top:72px';expect(bars.listPassed).toBeTrue();
  bars.scrollToListStart();expect(scrollTo).toHaveBeenCalledOnceWith({top:window.scrollY-372,behavior:'instant'});
  listTop=72;expect(bars.listPassed).toBeTrue();listTop=110;expect(bars.listPassed).toBeFalse();
 });
 it('ignores pages without departments',()=>{row().remove();expect(()=>scroll(-500)).not.toThrow();});
});
