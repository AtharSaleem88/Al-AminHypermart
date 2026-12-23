import { RailAutoScroll } from './rail-auto-scroll';
describe('Rail auto scroll',()=>{
 let section:HTMLElement;let rail:HTMLElement;let motion:RailAutoScroll;let moves:jasmine.Spy;
 let mobile:boolean;let reduced:boolean;
 const start=()=>{
  const media=(query:string)=>({matches:query.includes('reduced-motion')?reduced:mobile,addEventListener:()=>{},removeEventListener:()=>{}}) as unknown as MediaQueryList;
  (window.matchMedia as jasmine.Spy).and.callFake(media);
  let see!:IntersectionObserverCallback;
  spyOn(window,'IntersectionObserver').and.callFake(function(callback:IntersectionObserverCallback){see=callback;return {observe:()=>{},disconnect:()=>{}} as unknown as IntersectionObserver;} as any);
  motion=new RailAutoScroll(section);see([{isIntersecting:true} as IntersectionObserverEntry],null!);
 };
 beforeEach(()=>{
  mobile=true;reduced=false;jasmine.clock().install();spyOn(window,'matchMedia');spyOnProperty(document,'hidden').and.returnValue(false);
  section=document.createElement('section');section.style.cssText='position:fixed;top:0;left:0;width:300px';
  section.innerHTML='<div class="landing-product-rail" style="display:flex;overflow-x:auto;height:50px">'+'<div style="flex:0 0 300px"><button>Add</button></div>'.repeat(3)+'</div>';
  document.body.append(section);rail=section.querySelector('.landing-product-rail')!;
  moves=spyOn(rail,'scrollTo').and.callFake(((to:ScrollToOptions)=>{rail.scrollLeft=to.left!;}) as any);
 });
 afterEach(()=>{motion.destroy();section.remove();jasmine.clock().uninstall();});
 it('moves one card at a time on mobile and fades back to the start after the last one',()=>{
  start();jasmine.clock().tick(3400);expect(moves).not.toHaveBeenCalled();
  jasmine.clock().tick(100);expect(rail.scrollLeft).toBe(300);jasmine.clock().tick(3500);expect(rail.scrollLeft).toBe(600);
  const fade={cancel:()=>{},onfinish:null as any};spyOn(rail,'animate').and.returnValue(fade as unknown as Animation);
  jasmine.clock().tick(3500);expect(rail.scrollLeft).toBe(600);fade.onfinish();expect(rail.scrollLeft).toBe(0);
 });
 it('waits while the customer touches the row and for a moment after',()=>{
  start();section.dispatchEvent(new Event('touchstart'));jasmine.clock().tick(20000);expect(moves).not.toHaveBeenCalled();
  section.dispatchEvent(new Event('touchend'));jasmine.clock().tick(3900);expect(moves).not.toHaveBeenCalled();
  jasmine.clock().tick(100);expect(moves).toHaveBeenCalledTimes(1);
 });
 it('waits while a popup is open and stops after it is destroyed',()=>{
  start();const popup=document.createElement('dialog');popup.setAttribute('open','');document.body.append(popup);
  jasmine.clock().tick(7000);expect(moves).not.toHaveBeenCalled();popup.remove();
  jasmine.clock().tick(3500);expect(moves).toHaveBeenCalledTimes(1);motion.destroy();jasmine.clock().tick(20000);expect(moves).toHaveBeenCalledTimes(1);
 });
 it('stays still on desktop',()=>{mobile=false;start();jasmine.clock().tick(20000);expect(moves).not.toHaveBeenCalled();});
 it('stays still with reduced motion',()=>{reduced=true;start();jasmine.clock().tick(20000);expect(moves).not.toHaveBeenCalled();});
 it('stays still when every card fits',()=>{rail.replaceChildren(rail.children[0]);start();jasmine.clock().tick(20000);expect(moves).not.toHaveBeenCalled();});
});
